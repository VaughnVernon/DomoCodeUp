import { stage } from 'domo-actors'
import { InMemoryDocumentStore, type DocumentStore } from 'domo-tactical'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CancelOrder } from '../../src/ordering/model/commands'
import type { PublishedEvent } from '../../src/ordering/contracts/published-language'
import type { OrderId, OrderState } from '../../src/ordering/model/values'
import { ordering } from '../../src/ordering/ordering'
import { DocumentOrderRepository } from '../../src/ordering/infrastructure/DocumentOrderRepository'
import { OrderNumberProviderHandler } from '../../src/ordering/infrastructure/handlers/OrderNumberProviderHandler'
import { type Catalog, OrderPricingHandler } from '../../src/ordering/infrastructure/handlers/OrderPricingHandler'
import { buyer } from './examples'
import { OrderNumberProviderStandIn } from './handlers/OrderNumberProviderStandIn'
import { OrderPricingStandIn } from './handlers/OrderPricingStandIn'

/** Ordering as a whole, with stand-ins for the other contexts. */
describe('Ordering', () => {
  let store: DocumentStore
  let published: PublishedEvent[]
  const publish = vi.fn(async (event: PublishedEvent) => void published.push(event))
  const undelivered = vi.fn()
  const getProductsPricing = vi.fn<Catalog['getProductsPricing']>()
  const next = vi.fn<() => Promise<number>>()
  let context: ReturnType<typeof ordering>

  beforeEach(() => {
    vi.clearAllMocks()
    published = []
    store = stage().actorFor({
      type: () => 'DocumentStore',
      instantiator: () => ({ instantiate: () => new InMemoryDocumentStore() }),
    })
    const views = [
      { sku: 'book-iddd', description: 'Implementing Domain-Driven Design', priceInCents: 3999 },
      { sku: 'tote-bag', description: 'Harborline tote bag', priceInCents: 414 },
    ]
    getProductsPricing.mockImplementation(async (skus) => views.filter(({ sku }) => skus.includes(sku)))
    let last = 79_937_145_579
    next.mockImplementation(async () => ++last)
    context = ordering({
      store,
      undelivered,
      orderNumberProvider: new OrderNumberProviderHandler({ next }),
      orderPricing: new OrderPricingHandler({ getProductsPricing }),
      publisher: { publish },
    })
  })

  afterAll(() => stage().close())

  const request = {
    orderLines: [
      { sku: 'book-iddd', quantity: 1, assumedPriceInCents: 3999 },
      { sku: 'tote-bag', quantity: 2, assumedPriceInCents: 414 },
    ],
  }
  const place = async (): Promise<OrderId> => {
    const placed = await context.orders.placeOrder(buyer, request)
    if (placed.isFailure()) throw new Error(placed.error.reason)
    return placed.value.orderId
  }

  /** What the published Events say is still back-ordered, in turn. */
  const reported = () => published.flatMap((event) => ('backOrderedLines' in event ? [event.backOrderedLines] : []))

  it('takes an order from placement to dispatch', async () => {
    const orderId = await place()
    const { listeners, orders } = context

    await listeners.stockReserved.receive({ orderId, reservationId: 'r-1' })
    await listeners.paymentCaptured.receive({ orderId, paymentId: 'p-1' })
    await listeners.shipmentDispatched.receive({ orderId, shipmentId: 's-1' })

    expect(await orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Dispatched', shipmentId: 's-1', total: { cents: 4827 } })
    expect(published.map(({ type, version }) => `${type} ${version}`)).toEqual([
      'OrderPlaced 2.0.0',
      'ReservationRecorded 1.1.0',
      'PaymentRecorded 1.0.0',
      'OrderDispatched 2.0.0',
    ])
    expect(undelivered).not.toHaveBeenCalled()
  })

  it('announces a reservation once, however often it is reported', async () => {
    const orderId = await place()
    await context.listeners.stockReserved.receive({ orderId, reservationId: 'r-1' })
    await context.listeners.stockReserved.receive({ orderId, reservationId: 'r-1' })
    expect(reported()).toEqual([[]])
  })

  it('marks a back-ordered line on the Order, and says so', async () => {
    const orderId = await place()
    const stored = async () => (await store.read<OrderState>(orderId.value, 'Order')).state!.orderLines
    const [book, toteBag] = structuredClone(await stored())

    await context.listeners.stockReserved.receive({ orderId, reservationId: 'r-1', backOrderedLines: [toteBag!.id] })

    // Only `backOrdered` differs.
    expect(await stored()).toEqual([book, { ...toteBag, backOrdered: true }])
    expect(reported()).toEqual([[toteBag!.id]])
  })

  it('says which lines are still back-ordered as each is filled, and only once', async () => {
    const orderId = await place()
    const { listeners, orders } = context
    const lines = (await store.read<OrderState>(orderId.value, 'Order')).state!.orderLines.map(({ id }) => id)

    await listeners.stockReserved.receive({ orderId, reservationId: 'r-1', backOrderedLines: lines })
    await listeners.backOrderFilled.receive({ orderId, filledLines: [lines[0]!] })
    expect(await orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Reserved', filledLines: [lines[0]], backOrderedLines: [lines[1]] })

    await listeners.backOrderFilled.receive({ orderId, filledLines: [lines[1]!] })
    await listeners.backOrderFilled.receive({ orderId, filledLines: [lines[1]!] })
    // The last is what tells Billing that it can capture the payment.
    expect(reported()).toEqual([lines, [lines[1]], []])
    expect(published.flatMap((event) => ('filledLines' in event ? [event.filledLines] : []))).toEqual([[lines[0]], [lines[1]]])
    expect(await orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Reserved', filledLines: lines, backOrderedLines: [] })
  })

  it('cancels when the payment is declined', async () => {
    const orderId = await place()
    await context.listeners.paymentDeclined.receive({ orderId, reason: 'Payment declined' })
    expect(await context.orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Canceled', canceledBecause: 'Payment declined' })
    // No one asked, so it names no buyer. An empty one would say something else.
    const canceled = published.at(-1)
    expect(canceled).toMatchObject({ type: 'OrderCanceled', version: '2.1.0', orderId: orderId.value, reason: 'Payment declined' })
    expect(canceled).not.toHaveProperty('buyerId')
  })

  it('cancels for a declined payment that says nothing of why, though a shopper has to say', async () => {
    const orderId = await place()
    const refused = await context.orders.cancelOrder(buyer, orderId, ' ')
    expect(refused.isFailure() && refused.error.reason).toBe('A cancellation needs a reason.')
    await context.listeners.paymentDeclined.receive({ orderId, reason: '' })
    expect(await context.orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Canceled' })
  })

  it("shows and cancels an order only for the shopper who placed it", async () => {
    const orderId = await place()
    const other = { id: 'buyer-2' }
    const refused = await context.orders.cancelOrder(other, orderId, 'x')
    const unknown = await context.orders.cancelOrder(other, { value: 'unknown' }, 'x')

    expect(refused.isFailure() && refused.error.reason).toBe('There is no such order.')
    expect(unknown.isFailure() && unknown.error.reason).toBe('There is no such order.')
    expect(await context.orders.viewOrderStatus(other, orderId)).toBeUndefined()
    expect(await context.orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Placed' })
  })

  it('does not reveal that the order of someone else is already canceled', async () => {
    const orderId = await place()
    await context.orders.cancelOrder(buyer, orderId, 'x')
    const refused = await context.orders.cancelOrder({ id: 'buyer-2' }, orderId, 'x')
    expect(refused.isFailure() && refused.error.reason).toBe('There is no such order.')
  })

  it('asks the Catalog once, for each product once', async () => {
    const [book] = request.orderLines
    await context.orders.placeOrder(buyer, { orderLines: [book!, ...request.orderLines] })
    expect(getProductsPricing.mock.calls).toEqual([[['book-iddd', 'tote-bag']]])
  })

  it.each([
    ['has changed since the shopper saw it', 4499],
    ['was altered in the request', 1],
  ])('rejects an order when a price %s, and says what it is now', async (_why, assumedPriceInCents) => {
    const [book, toteBag] = request.orderLines
    const placed = await context.orders.placeOrder(buyer, { orderLines: [{ ...book!, assumedPriceInCents }, toteBag!] })

    if (placed.isFailure()) throw new Error(placed.error.reason)
    const { orderId, events } = placed.value
    expect(events).toMatchObject([
      { type: 'OrderRejected', priceDifferences: [{ sku: 'book-iddd', assumedPriceInCents, officialPriceInCents: 3999 }] },
    ])
    expect((await store.read<OrderState>(orderId.value, 'Order')).state).toMatchObject({ status: { code: 'Rejected' } })
    // It uses no number. Other contexts can hear of it.
    expect(next).not.toHaveBeenCalled()
    expect(published).toMatchObject([
      {
        type: 'OrderRejected',
        version: '1.0.0',
        orderId: orderId.value,
        buyerId: buyer.id,
        priceDifferences: [{ sku: 'book-iddd', assumedPriceInCents, officialPriceInCents: 3999 }],
      },
    ])
    expect(undelivered).not.toHaveBeenCalled()
    // Its shopper, and no one else, sees that it was rejected, and why.
    expect(await context.orders.viewOrderStatus(buyer, orderId)).toEqual({
      orderId,
      buyer,
      status: 'Rejected',
      filledLines: [],
      backOrderedLines: [],
      priceDifferences: [{ sku: 'book-iddd', assumedPriceInCents, officialPriceInCents: 3999 }],
    })
    expect(await context.orders.viewOrderStatus({ id: 'buyer-2' }, orderId)).toBeUndefined()
  })

  it('gives each order an id that sorts by time, and a number that people can read', async () => {
    const [first, second] = [await place(), await place()]
    const uuidv7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    expect(first.value).toMatch(uuidv7)
    expect(second.value > first.value).toBe(true)
    expect(await context.orders.viewOrderStatus(buyer, first)).toMatchObject({ orderId: first, orderNumber: { value: 'HQ799-3714-5580' } })
    expect(await context.orders.viewOrderStatus(buyer, second)).toMatchObject({ orderNumber: { value: 'HQ799-3714-5581' } })
    expect(published).toMatchObject([{ orderId: first.value, orderNumber: 'HQ799-3714-5580' }, { orderId: second.value }])

    const ids = published.map(({ id }) => id)
    for (const id of ids) expect(id).toMatch(uuidv7)
    expect(new Set([...ids, first.value, second.value]).size).toBe(4)
  })

  it('finds no order by its number', async () => {
    await place()
    expect(await context.orders.viewOrderStatus(buyer, { value: 'HQ799-3714-5580' })).toBeUndefined()
  })

  it('places nothing without a number, and can be asked again', async () => {
    next.mockRejectedValueOnce(new Error('The sequence is down'))
    await expect(context.orders.placeOrder(buyer, request)).rejects.toThrow('The sequence is down')
    next.mockResolvedValueOnce(100_000_000_000)
    await expect(context.orders.placeOrder(buyer, request)).rejects.toThrow("can't be an order number")
    expect(published).toEqual([])
    await place()
    expect(published).toHaveLength(1)
  })

  it('takes a price from nowhere but the Catalog', async () => {
    const orderLines = request.orderLines.map((line) => ({ ...line, lineId: 'mine', description: 'x', priceInCents: 1 }))
    await context.orders.placeOrder(buyer, { orderLines })
    const [placed] = published
    expect(placed).toMatchObject({ type: 'OrderPlaced', totalInCents: 4827, orderLines: [{ priceInCents: 3999 }, { priceInCents: 414 }] })
    expect(JSON.stringify(placed)).not.toContain('mine')
  })

  it('places nothing while the Catalog is down, and can be asked again', async () => {
    getProductsPricing.mockRejectedValueOnce(new Error('The Catalog is down'))
    await expect(context.orders.placeOrder(buyer, request)).rejects.toThrow('The Catalog is down')
    expect(published).toEqual([])
    await place()
    expect(published).toHaveLength(1)
  })

  it('refuses a product the Catalog does not have', async () => {
    const placed = await context.orders.placeOrder(buyer, { ...request, orderLines: [{ sku: 'nope', quantity: 1, assumedPriceInCents: 1 }] })
    expect(placed.isFailure() && placed.error.reason).toBe('The Catalog does not have that product.')
    expect(published).toEqual([])
  })

  it.each([0, -1, 1.5, Number.NaN])('refuses a quantity of %s', async (quantity) => {
    const lines = [...request.orderLines, { sku: 'tote-bag', quantity, assumedPriceInCents: 414 }]
    const placed = await context.orders.placeOrder(buyer, { ...request, orderLines: lines })
    expect(placed.isFailure() && placed.error.reason).toBe('A quantity is a whole number of at least one.')
    expect(published).toEqual([])
  })

  it('refuses to act on an order that was never placed', async () => {
    const orderId = { value: 'unknown' }
    const decision = await context.orders.cancelOrder(buyer, orderId, 'x')
    expect(decision.isFailure() && decision.error.reason).toBe('There is no such order.')
  })

  it('keeps an order when a handler fails, and reports what was not delivered', async () => {
    publish.mockRejectedValueOnce(new Error('The broker is down'))
    const orderId = await place()
    expect(undelivered).toHaveBeenCalledOnce()
    expect(await context.orders.viewOrderStatus(buyer, orderId)).toMatchObject({ status: 'Placed' })
  })

  it('restores an Order from its stored state', async () => {
    const orderId = await place()
    const elsewhere = await new DocumentOrderRepository(store, new OrderNumberProviderStandIn(), new OrderPricingStandIn()).orderOf(orderId)
    const canceled = await elsewhere.cancelOrder(new CancelOrder(orderId, buyer, 'x'))
    expect(canceled.isSuccess() && canceled.value).toHaveLength(1)
  })

  it('will not save over a newer state, and then judges by it', async () => {
    const orderId = await place()
    const here = await new DocumentOrderRepository(store, new OrderNumberProviderStandIn(), new OrderPricingStandIn()).orderOf(orderId)
    const there = await new DocumentOrderRepository(store, new OrderNumberProviderStandIn(), new OrderPricingStandIn()).orderOf(orderId)
    const cancel = new CancelOrder(orderId, buyer, 'x')
    // Both load the placed Order; `there` is made to load first by an answer that changes nothing.
    await here.placeOrder({ orderLines: [] } as never)
    await there.placeOrder({ orderLines: [] } as never)
    await there.cancelOrder(cancel)

    await expect(here.cancelOrder(cancel)).rejects.toThrow('Version conflict')
    const again = await here.cancelOrder(cancel)
    expect(again.isSuccess() && again.value).toEqual([])
  })

  it('leaves an Order as it was when it cannot be saved', async () => {
    const orderId = await place()
    let down = true
    const failing = new Proxy(store, {
      get: (target, name) =>
        name === 'write' && down ? () => Promise.reject(new Error('The store is down')) : Reflect.get(target, name).bind(target),
    })
    const order = await new DocumentOrderRepository(failing, new OrderNumberProviderStandIn(), new OrderPricingStandIn()).orderOf(orderId)
    const cancel = new CancelOrder(orderId, buyer, 'x')

    await expect(order.cancelOrder(cancel)).rejects.toThrow('The store is down')
    down = false
    const again = await order.cancelOrder(cancel)
    expect(again.isSuccess() && again.value).toHaveLength(1)
  })
})
