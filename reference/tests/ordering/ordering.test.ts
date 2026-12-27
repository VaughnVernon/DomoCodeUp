import { stage } from 'domo-actors'
import { InMemoryDocumentStore, type DocumentStore } from 'domo-tactical'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CancelOrder } from '../../src/ordering/model/commands'
import type { PublishedEvent } from '../../src/ordering/contracts/published-language'
import type { OrderNumber, OrderState } from '../../src/ordering/model/values'
import { ordering } from '../../src/ordering/ordering'
import { DocumentOrderRepository } from '../../src/ordering/infrastructure/DocumentOrderRepository'
import { type Catalog, OrderPricingHandler } from '../../src/ordering/infrastructure/handlers/OrderPricingHandler'
import { buyer } from './examples'
import { OrderPricingStandIn } from './handlers/OrderPricingStandIn'

/** Ordering as a whole, with stand-ins for the other contexts. */
describe('Ordering', () => {
  let store: DocumentStore
  let published: PublishedEvent[]
  const publish = vi.fn(async (event: PublishedEvent) => void published.push(event))
  const undelivered = vi.fn()
  const getProductsPricing = vi.fn<Catalog['getProductsPricing']>()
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
    context = ordering({
      store,
      undelivered,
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
  const place = async (): Promise<OrderNumber> => {
    const placed = await context.orders.placeOrder(buyer, request)
    if (placed.isFailure()) throw new Error(placed.error.reason)
    return placed.value.orderNumber
  }

  /** What the published Events say is still back-ordered, in turn. */
  const reported = () => published.flatMap((event) => ('backOrderedLines' in event ? [event.backOrderedLines] : []))

  it('takes an order from placement to dispatch', async () => {
    const orderNumber = await place()
    const { listeners, orders } = context

    await listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1' })
    await listeners.paymentCaptured.receive({ orderNumber, paymentId: 'p-1' })
    await listeners.shipmentDispatched.receive({ orderNumber, shipmentId: 's-1' })

    expect(await orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Dispatched', shipmentId: 's-1', total: { cents: 4827 } })
    expect(published.map(({ type, version }) => `${type} ${version}`)).toEqual([
      'OrderPlaced 2.0.0',
      'ReservationRecorded 1.0.0',
      'OrderDispatched 2.0.0',
    ])
    expect(undelivered).not.toHaveBeenCalled()
  })

  it('announces a reservation once, however often it is reported', async () => {
    const orderNumber = await place()
    await context.listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1' })
    await context.listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1' })
    expect(reported()).toEqual([[]])
  })

  it('marks a back-ordered line on the Order, and says so', async () => {
    const orderNumber = await place()
    const stored = async () => (await store.read<OrderState>(orderNumber.value, 'Order')).state!.orderLines
    const [book, toteBag] = structuredClone(await stored())

    await context.listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1', backOrderedLines: [toteBag!.id] })

    // Only `backOrdered` differs.
    expect(await stored()).toEqual([book, { ...toteBag, backOrdered: true }])
    expect(reported()).toEqual([[toteBag!.id]])
  })

  it('says which lines are still back-ordered as each is filled, and only once', async () => {
    const orderNumber = await place()
    const { listeners, orders } = context
    const lines = (await store.read<OrderState>(orderNumber.value, 'Order')).state!.orderLines.map(({ id }) => id)

    await listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1', backOrderedLines: lines })
    await listeners.backOrderFilled.receive({ orderNumber, filledLines: [lines[0]!] })
    expect(await orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Reserved', backOrderedLines: [lines[1]] })

    await listeners.backOrderFilled.receive({ orderNumber, filledLines: [lines[1]!] })
    await listeners.backOrderFilled.receive({ orderNumber, filledLines: [lines[1]!] })
    // The last is what tells Billing that it can capture the payment.
    expect(reported()).toEqual([lines, [lines[1]], []])
    expect(await orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Reserved', backOrderedLines: [] })
  })

  it('cancels when the payment is declined', async () => {
    const orderNumber = await place()
    await context.listeners.paymentDeclined.receive({ orderNumber, reason: 'Payment declined' })
    expect(await context.orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Canceled', canceledBecause: 'Payment declined' })
  })

  it("shows and cancels an order only for the shopper who placed it", async () => {
    const orderNumber = await place()
    const other = { id: 'buyer-2' }
    const refused = await context.orders.cancelOrder(other, orderNumber, 'x')
    const unknown = await context.orders.cancelOrder(other, { value: 'unknown' }, 'x')

    expect(refused.isFailure() && refused.error.reason).toBe('There is no such order.')
    expect(unknown.isFailure() && unknown.error.reason).toBe('There is no such order.')
    expect(await context.orders.viewOrderStatus(other, orderNumber)).toBeUndefined()
    expect(await context.orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Placed' })
  })

  it('does not reveal that the order of someone else is already canceled', async () => {
    const orderNumber = await place()
    await context.orders.cancelOrder(buyer, orderNumber, 'x')
    const refused = await context.orders.cancelOrder({ id: 'buyer-2' }, orderNumber, 'x')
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
    const { orderNumber, events } = placed.value
    expect(events).toMatchObject([
      { type: 'OrderRejected', priceDifferences: [{ sku: 'book-iddd', assumedPriceInCents, officialPriceInCents: 3999 }] },
    ])
    expect((await store.read<OrderState>(orderNumber.value, 'Order')).state).toMatchObject({ status: { code: 'Rejected' } })
    // Nobody else hears of it, and there is no status to follow.
    expect(published).toEqual([])
    expect(undelivered).not.toHaveBeenCalled()
    expect(await context.orders.viewOrderStatus(buyer, orderNumber)).toBeUndefined()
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
    const orderNumber = { value: 'unknown' }
    const decision = await context.orders.cancelOrder(buyer, orderNumber, 'x')
    expect(decision.isFailure() && decision.error.reason).toBe('There is no such order.')
  })

  it('keeps an order when a handler fails, and reports what was not delivered', async () => {
    publish.mockRejectedValueOnce(new Error('The broker is down'))
    const orderNumber = await place()
    expect(undelivered).toHaveBeenCalledOnce()
    expect(await context.orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Placed' })
  })

  it('restores an Order from its stored state', async () => {
    const orderNumber = await place()
    const elsewhere = await new DocumentOrderRepository(store, new OrderPricingStandIn()).orderOf(orderNumber)
    const canceled = await elsewhere.cancelOrder(new CancelOrder(orderNumber, buyer, 'x'))
    expect(canceled.isSuccess() && canceled.value).toHaveLength(1)
  })

  it('will not save over a newer state, and then judges by it', async () => {
    const orderNumber = await place()
    const here = await new DocumentOrderRepository(store, new OrderPricingStandIn()).orderOf(orderNumber)
    const there = await new DocumentOrderRepository(store, new OrderPricingStandIn()).orderOf(orderNumber)
    const cancel = new CancelOrder(orderNumber, buyer, 'x')
    // Both load the placed Order; `there` is made to load first by an answer that changes nothing.
    await here.placeOrder({ orderLines: [] } as never)
    await there.placeOrder({ orderLines: [] } as never)
    await there.cancelOrder(cancel)

    await expect(here.cancelOrder(cancel)).rejects.toThrow('Version conflict')
    const again = await here.cancelOrder(cancel)
    expect(again.isSuccess() && again.value).toEqual([])
  })

  it('leaves an Order as it was when it cannot be saved', async () => {
    const orderNumber = await place()
    let down = true
    const failing = new Proxy(store, {
      get: (target, name) =>
        name === 'write' && down ? () => Promise.reject(new Error('The store is down')) : Reflect.get(target, name).bind(target),
    })
    const order = await new DocumentOrderRepository(failing, new OrderPricingStandIn()).orderOf(orderNumber)
    const cancel = new CancelOrder(orderNumber, buyer, 'x')

    await expect(order.cancelOrder(cancel)).rejects.toThrow('The store is down')
    down = false
    const again = await order.cancelOrder(cancel)
    expect(again.isSuccess() && again.value).toHaveLength(1)
  })
})
