import { randomUUID } from 'node:crypto'
import { stage } from 'domo-actors'
import type { DocumentStore } from 'domo-tactical'
import type { Order } from '../generated/Order'
import type { OrderRepository } from '../generated/ports'
import type { OrderNumberFields } from '../generated/values'
import { OrderActor } from '../model/OrderActor'

/** Orders in a document store: in memory for the tests, PostgreSQL otherwise. */
export class DocumentOrderRepository implements OrderRepository {
  // One actor for each Order in this process, so that its Commands queue behind one another.
  private readonly active = new Map<string, Order>()

  constructor(private readonly store: DocumentStore) {}

  async nextOrderNumber(): Promise<OrderNumberFields> {
    return { value: `HQ-${randomUUID()}` }
  }

  async orderOf(orderNumber: OrderNumberFields): Promise<Order> {
    const known = this.active.get(orderNumber.value)
    if (known) return known
    const order = stage().actorFor<Order>({
      type: () => 'Order',
      instantiator: () => ({ instantiate: () => new OrderActor(orderNumber, this.store) }),
    })
    this.active.set(orderNumber.value, order)
    return order
  }
}
