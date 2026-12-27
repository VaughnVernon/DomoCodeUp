import { stage } from 'domo-actors'
import { InMemoryDocumentStore, type DocumentStore } from 'domo-tactical'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CancelOrder } from '../../src/ordering/model/commands'
import type { PublishedEvent } from '../../src/ordering/contracts/published-language'
import type { OrderState, OrderNumber } from '../../src/ordering/model/values'
import { ordering } from '../../src/ordering/ordering'
import { DocumentOrderRepository } from '../../src/ordering/infrastructure/DocumentOrderRepository'
import { buyer, orderLines } from './examples'

/** Ordering as a whole, with stand-ins for the other contexts. */
describe('Ordering', () => {
  let store: DocumentStore
  let published: PublishedEvent[]
  const inventory = { reserveStock: vi.fn(async () => {}) }
  const billing = { capturePayment: vi.fn(async () => {}) }
  const undelivered = vi.fn()
  let context: ReturnType<typeof ordering>

  beforeEach(() => {
    vi.clearAllMocks()
    published = []
    store = stage().actorFor({
      type: () => 'DocumentStore',
      instantiator: () => ({ instantiate: () => new InMemoryDocumentStore() }),
    })
    const products = orderLines.map((line) => line.product)
    context = ordering({
      store,
      inventory,
      billing,
      undelivered,
      catalog: { productOf: async (sku) => products.find((product) => product.sku === sku) },
      publisher: { publish: async (event) => void published.push(event) },
    })
  })

  afterAll(() => stage().close())

  const request = {
    orderLines: [
      { sku: 'book-iddd', quantity: 1 },
      { sku: 'tote-bag', quantity: 2 },
    ],
  }
  const place = async (): Promise<OrderNumber> => {
    const placed = await context.orders.placeOrder(buyer, request)
    if (placed.isFailure()) throw new Error(placed.error.reason)
    return placed.value
  }

  it('takes an order from placement to dispatch', async () => {
    const orderNumber = await place()
    const { listeners, orders } = context
    expect(inventory.reserveStock).toHaveBeenCalledOnce()

    await listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1' })
    expect(billing.capturePayment).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ orderNumber }))

    await listeners.paymentCaptured.receive({ orderNumber, paymentId: 'p-1' })
    await listeners.shipmentDispatched.receive({ orderNumber, shipmentId: 's-1' })

    expect(await orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Dispatched', shipmentId: 's-1', total: { cents: 4827 } })
    expect(published.map(({ type, version }) => `${type} ${version}`)).toEqual(['OrderPlaced 2.0.0', 'OrderDispatched 2.0.0'])
    expect(undelivered).not.toHaveBeenCalled()
  })

  it('asks for the payment once, however often the reservation is reported', async () => {
    const orderNumber = await place()
    await context.listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1' })
    await context.listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1' })
    expect(billing.capturePayment).toHaveBeenCalledOnce()
  })

  it('marks a back-ordered line on the Order, and draws no payment for it yet', async () => {
    const orderNumber = await place()
    const stored = async () => (await store.read<OrderState>(orderNumber.value, 'Order')).state!.orderLines
    const [book, toteBag] = structuredClone(await stored())

    await context.listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1', backOrderedLines: [toteBag!.id] })

    // Only `backOrdered` differs.
    expect(await stored()).toEqual([book, { ...toteBag, backOrdered: true }])
    expect(billing.capturePayment).not.toHaveBeenCalled()
  })

  it('draws the payment once every back-ordered line is filled, and only once', async () => {
    const orderNumber = await place()
    const { listeners, orders } = context
    const lines = (await store.read<OrderState>(orderNumber.value, 'Order')).state!.orderLines.map(({ id }) => id)

    await listeners.stockReserved.receive({ orderNumber, reservationId: 'r-1', backOrderedLines: lines })
    await listeners.backOrderFilled.receive({ orderNumber, filledLines: [lines[0]!] })
    expect(billing.capturePayment).not.toHaveBeenCalled()
    expect(await orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Reserved', backOrderedLines: [lines[1]] })

    await listeners.backOrderFilled.receive({ orderNumber, filledLines: [lines[1]!] })
    await listeners.backOrderFilled.receive({ orderNumber, filledLines: [lines[1]!] })
    expect(billing.capturePayment).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ orderNumber }))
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

  it('refuses a product the Catalog does not have', async () => {
    const placed = await context.orders.placeOrder(buyer, { ...request, orderLines: [{ sku: 'nope', quantity: 1 }] })
    expect(placed.isFailure()).toBe(true)
    expect(published).toEqual([])
  })

  it.each([0, -1, 1.5, Number.NaN])('refuses a quantity of %s', async (quantity) => {
    const lines = [...request.orderLines, { sku: 'tote-bag', quantity }]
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
    inventory.reserveStock.mockRejectedValueOnce(new Error('Inventory is down'))
    const orderNumber = await place()
    expect(undelivered).toHaveBeenCalledOnce()
    expect(await context.orders.viewOrderStatus(buyer, orderNumber)).toMatchObject({ status: 'Placed' })
  })

  it('restores an Order from its stored state', async () => {
    const orderNumber = await place()
    const elsewhere = await new DocumentOrderRepository(store).orderOf(orderNumber)
    const canceled = await elsewhere.cancelOrder(new CancelOrder(orderNumber, buyer, 'x'))
    expect(canceled.isSuccess() && canceled.value).toHaveLength(1)
  })

  it('will not save over a newer state, and then judges by it', async () => {
    const orderNumber = await place()
    const here = await new DocumentOrderRepository(store).orderOf(orderNumber)
    const there = await new DocumentOrderRepository(store).orderOf(orderNumber)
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
    const order = await new DocumentOrderRepository(failing).orderOf(orderNumber)
    const cancel = new CancelOrder(orderNumber, buyer, 'x')

    await expect(order.cancelOrder(cancel)).rejects.toThrow('The store is down')
    down = false
    const again = await order.cancelOrder(cancel)
    expect(again.isSuccess() && again.value).toHaveLength(1)
  })
})
