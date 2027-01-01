// Yours. CodeUp! created this file once, and never changes it.

import type { OrderEvent } from '../events'
import type { Id } from '../values'
import type { OrderStatusView } from '../views'

/** The View's `filledLines`, which no one Event carries: each Back-Order Fill Recorded adds its lines to those before. */
export class OrderStatusViewFilledLinesHandler {
  static handle(event: OrderEvent, before: OrderStatusView | undefined): readonly Id[] {
    const filled = before?.filledLines ?? []
    // A fill can name a line again beside a new one, and it is shown once.
    return event.type === 'BackOrderFillRecorded' ? [...new Set([...filled, ...event.filledLines])] : filled
  }
}
