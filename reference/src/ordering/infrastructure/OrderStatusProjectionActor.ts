import { Actor, stage, type ActorProtocol } from 'domo-actors'
import type { DocumentStore } from 'domo-tactical'
import type { OrderEvent } from '../generated/events'
import type { OrderStatusViews } from '../generated/ports'
import type { OrderNumberFields } from '../generated/values'
import type { OrderStatusView } from '../generated/views'
import { project } from '../model/order-status-view'

const TYPE = 'OrderStatusView'

export interface OrderStatusProjection extends ActorProtocol, OrderStatusViews {
  when(event: OrderEvent): Promise<void>
}

/** Keeps the Order Status View. As an actor it applies one Event at a time. */
export class OrderStatusProjectionActor extends Actor implements OrderStatusProjection {
  constructor(private readonly store: DocumentStore) {
    super()
  }

  static start(store: DocumentStore): OrderStatusProjection {
    return stage().actorFor<OrderStatusProjection>({
      type: () => 'OrderStatusProjection',
      instantiator: () => ({ instantiate: () => new OrderStatusProjectionActor(store) }),
    })
  }

  async when(event: OrderEvent): Promise<void> {
    const value = event.orderNumber
    const read = await this.store.read<OrderStatusView>(value, TYPE)
    const next = project(read.state ?? undefined, event)
    if (!next) throw new Error('An Event arrived for an order that has no Order Placed.')
    const written = await this.store.write(value, TYPE, next, Math.max(read.stateVersion, 0) + 1)
    if (!written.outcome.success) throw written.outcome.error
  }

  async viewOf(orderNumber: OrderNumberFields): Promise<OrderStatusView | undefined> {
    return (await this.store.read<OrderStatusView>(orderNumber.value, TYPE)).state ?? undefined
  }
}
