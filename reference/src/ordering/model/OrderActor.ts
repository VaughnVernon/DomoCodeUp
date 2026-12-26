import { Outcome, type DocumentStore } from 'domo-tactical'
import { StoredStateEntity } from '../../stored-state/StoredStateEntity'
import type { CancelOrder, PlaceOrder, RecordDispatch, RecordPayment, RecordReservation } from '../generated/commands'
import {
  OrderCanceled,
  OrderDispatched,
  OrderPlaced,
  PaymentRecorded,
  ReservationRecorded,
  type OrderEvent,
} from '../generated/events'
import { Rejection, type Decision, type Order } from '../generated/Order'
import type { OrderFields, OrderNumberFields } from '../generated/values'
import { Money } from './Money'
import { OrderLine } from './OrderLine'
import { OrderStatus } from './OrderStatus'

/** An Order's behavior. As an actor it handles one Command at a time. */
export class OrderActor extends StoredStateEntity<OrderFields> implements Order {
  constructor(
    private readonly orderNumber: OrderNumberFields,
    store: DocumentStore,
  ) {
    super(store, 'Order', orderNumber.value)
  }

  async placeOrder({ buyer, orderLines }: PlaceOrder): Promise<Decision> {
    if (this.state()) return ignored()
    if (orderLines.length === 0) return refused('An order has at least one line.')
    // Not in the models yet. Without it, a negative quantity would lower the total.
    if (!orderLines.every(({ quantity }) => Number.isSafeInteger(quantity) && quantity >= 1))
      return refused('A quantity is a whole number of at least one.')

    const lines = orderLines.map((line) => OrderLine.of(line))
    const total = lines.reduce((sum, line) => sum.plus(line.total()), Money.ZERO)

    const { value } = this.orderNumber
    return this.accept(
      { orderNumber: this.orderNumber, buyer, status: OrderStatus.PLACED, orderLines: lines, total },
      new OrderPlaced(value, buyer.id, lines.map((line) => line.ordered()), total.cents),
    )
  }

  async recordReservation({ reservationId, backOrderedLines }: RecordReservation): Promise<Decision> {
    const order = this.state()
    if (!order) return neverPlaced()
    const status = new OrderStatus(order.status)
    if (status.hasReached('Reserved')) return ignored()
    if (status.hasReached('Canceled')) return refused('The order is canceled.')

    // Copies: the Order's own state changes only when `accept` has stored it.
    const orderLines = order.orderLines.map((line) => new OrderLine(line))
    orderLines.filter((line) => backOrderedLines.includes(line.id)).forEach((line) => line.markBackOrdered())

    const { value } = this.orderNumber
    return this.accept(
      { ...order, status: status.reach('Reserved'), orderLines },
      new ReservationRecorded(value, reservationId, backOrderedLines),
    )
  }

  async recordPayment({ paymentId }: RecordPayment): Promise<Decision> {
    const order = this.state()
    if (!order) return neverPlaced()
    const status = new OrderStatus(order.status)
    if (status.hasReached('Captured')) return ignored()
    if (status.hasReached('Canceled')) return refused('The order is canceled.')
    if (!status.hasReached('Reserved')) return refused("The order's stock is not reserved.")

    const { value } = this.orderNumber
    return this.accept({ ...order, status: status.reach('Captured') }, new PaymentRecorded(value, paymentId))
  }

  async recordDispatch({ shipmentId }: RecordDispatch): Promise<Decision> {
    const order = this.state()
    if (!order) return neverPlaced()
    const status = new OrderStatus(order.status)
    if (status.hasReached('Dispatched')) return ignored()
    if (status.hasReached('Canceled')) return refused('The order is canceled.')
    if (!status.hasReached('Captured')) return refused("The order's payment is not captured.")

    const { value } = this.orderNumber
    return this.accept({ ...order, status: status.reach('Dispatched') }, new OrderDispatched(value, shipmentId))
  }

  async cancelOrder({ buyer, reason }: CancelOrder): Promise<Decision> {
    const order = this.state()
    if (!order) return neverPlaced()
    // First, and in the same words as for no order at all, so that nobody learns of an order that is not theirs.
    if (buyer && buyer.id !== order.buyer.id) return refused('There is no such order.')
    const status = new OrderStatus(order.status)
    if (status.hasReached('Canceled')) return ignored()
    if (status.hasReached('Dispatched')) return refused('The order is already dispatched.')

    const { value } = this.orderNumber
    return this.accept({ ...order, status: status.reach('Canceled') }, new OrderCanceled(value, buyer?.id, reason))
  }

  private async accept(next: OrderFields, event: OrderEvent): Promise<Decision> {
    await this.save(next, [event])
    return Outcome.success([event])
  }
}

const ignored = (): Decision => Outcome.success([])
const refused = (reason: string): Decision => Outcome.failure(new Rejection(reason))
const neverPlaced = (): Decision => refused('There is no such order.')
