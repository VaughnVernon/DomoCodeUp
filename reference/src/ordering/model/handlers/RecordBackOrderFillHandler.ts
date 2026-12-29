// Yours. CodeUp! created this file once, and never changes it.

import type { RecordBackOrderFill } from '../commands'
import { BackOrderFillRecorded } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'

export class RecordBackOrderFillHandler {
  static handle(order: OrderState | undefined, { filledLines }: RecordBackOrderFill): OrderResult {
    if (!order) return refused('There is no such order.')
    const known = filledLines.every((id) => order.orderLines.some((line) => line.id === id))
    const filled = order.orderLines.filter(({ id, backOrdered }) => backOrdered && filledLines.includes(id))
    // Every line it names was recorded before, so the order lines are what recognize a repeat (D21).
    if (order.status.hasReached('Reserved') && known && filled.length === 0) return ignored()
    if (order.status.hasReached('Canceled')) return refused('The order is canceled.')
    if (!order.status.hasReached('Reserved')) return refused("The order's stock is not reserved.")
    if (!known) return refused('The order does not have that line.')

    for (const line of filled) line.backOrdered = false
    const stillBackOrdered = order.orderLines.filter(({ backOrdered }) => backOrdered).map(({ id }) => id)
    return accepted(order, new BackOrderFillRecorded(order.orderId.value, filledLines, stillBackOrdered))
  }
}
