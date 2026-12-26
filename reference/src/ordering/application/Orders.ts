import { randomUUID } from 'node:crypto'
import { Outcome } from 'domo-tactical'
import { CancelOrder, PlaceOrder, type RecordDispatch, type RecordPayment, type RecordReservation } from '../generated/commands'
import type { OrderEvent } from '../generated/events'
import { Rejection, type Decision, type Order } from '../generated/Order'
import type { OrderRepository, OrderStatusViews } from '../generated/ports'
import type { BuyerFields, OrderedLine, OrderNumberFields } from '../generated/values'
import type { OrderStatusView } from '../generated/views'
import type { Catalog } from '../model/ports'

/** What the shopper's browser may say. A price or description from there is never accepted. */
export interface OrderRequest {
  readonly orderLines: readonly { readonly sku: string; readonly quantity: number }[]
}

export type EventsHandler = (events: readonly OrderEvent[]) => Promise<void>

/** The way into Ordering, for the shopper's requests and for what other contexts report. */
export class Orders {
  constructor(
    private readonly repository: OrderRepository,
    private readonly catalog: Catalog,
    private readonly statuses: OrderStatusViews,
    private readonly emitted: EventsHandler,
  ) {}

  /** `buyer` comes from the session, not from the request. */
  async placeOrder(buyer: BuyerFields, request: OrderRequest): Promise<Outcome<Rejection, OrderNumberFields>> {
    const orderLines: OrderedLine[] = []
    for (const { sku, quantity } of request.orderLines) {
      const product = await this.catalog.productOf(sku)
      if (!product) return Outcome.failure(new Rejection('The Catalog does not have that product.'))
      const { description, price } = product
      orderLines.push({ lineId: randomUUID(), sku: product.sku, description, priceInCents: price.cents, quantity })
    }
    const orderNumber = await this.repository.nextOrderNumber()
    const command = new PlaceOrder(buyer, orderLines)
    const decision = await this.tell(orderNumber, (order) => order.placeOrder(command))
    return decision.isFailure() ? Outcome.failure(decision.error) : Outcome.success(orderNumber)
  }

  recordReservation(command: RecordReservation): Promise<Decision> {
    return this.tell(command.orderNumber, (order) => order.recordReservation(command))
  }

  recordPayment(command: RecordPayment): Promise<Decision> {
    return this.tell(command.orderNumber, (order) => order.recordPayment(command))
  }

  recordDispatch(command: RecordDispatch): Promise<Decision> {
    return this.tell(command.orderNumber, (order) => order.recordDispatch(command))
  }

  /** For the shopper, who may cancel only their own order. `buyer` comes from the session, not from the request. */
  cancelOrder(buyer: BuyerFields, orderNumber: OrderNumberFields, reason: string): Promise<Decision> {
    return this.cancel(new CancelOrder(orderNumber, buyer, reason))
  }

  /** For Billing's Payment Declined, where no shopper is asking. Never offer this to one: it checks no ownership. */
  cancelUnpaidOrder(orderNumber: OrderNumberFields, reason: string): Promise<Decision> {
    return this.cancel(new CancelOrder(orderNumber, undefined, reason))
  }

  /** The status of the shopper's own order; undefined for anyone else's. `buyer` comes from the session. */
  async statusOf(buyer: BuyerFields, orderNumber: OrderNumberFields): Promise<OrderStatusView | undefined> {
    const view = await this.statuses.viewOf(orderNumber)
    return view?.buyer.id === buyer.id ? view : undefined
  }

  private cancel(command: CancelOrder): Promise<Decision> {
    return this.tell(command.orderNumber, (order) => order.cancelOrder(command))
  }

  private async tell(orderNumber: OrderNumberFields, command: (order: Order) => Promise<Decision>): Promise<Decision> {
    const decision = await command(await this.repository.orderOf(orderNumber))
    if (decision.isSuccess()) await this.emitted(decision.value)
    return decision
  }
}
