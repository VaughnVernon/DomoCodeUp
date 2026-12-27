// Yours. CodeUp! created this file once, and never changes it.

import { OrderStatus, type Stage } from '../values'

export class OrderStatusReachHandler {
  static handle({ stagesReached }: OrderStatus, stage: Stage): OrderStatus {
    return new OrderStatus(stage, [...stagesReached, stage])
  }
}
