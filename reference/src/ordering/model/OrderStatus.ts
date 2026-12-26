import type { OrderStatusFields, Stage } from '../generated/values'

/**
 * Names the Order's stage, and knows every stage it has reached. That is how the Order recognizes a report it has
 * already recorded, whatever has happened since (D21).
 */
export class OrderStatus implements OrderStatusFields {
  static readonly PLACED = new OrderStatus({ code: 'Placed', stagesReached: ['Placed'] })

  readonly code: Stage
  readonly stagesReached: readonly Stage[]

  constructor(fields: OrderStatusFields) {
    this.code = fields.code
    this.stagesReached = fields.stagesReached
  }

  hasReached(stage: Stage): boolean {
    return this.stagesReached.includes(stage)
  }

  reach(stage: Stage): OrderStatus {
    return new OrderStatus({ code: stage, stagesReached: [...this.stagesReached, stage] })
  }
}
