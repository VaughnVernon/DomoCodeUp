// Yours. CodeUp! created this file once, and never changes it.

import type { OrderStatus, Stage } from '../values'

/** This is how an Order recognizes a report it has already recorded, whatever has happened since (D21). */
export class OrderStatusHasReachedHandler {
  static handle({ stagesReached }: OrderStatus, stage: Stage): boolean {
    return stagesReached.includes(stage)
  }
}
