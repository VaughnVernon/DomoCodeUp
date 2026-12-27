// Yours. CodeUp! created this file once, and never changes it.

import type { ReserveOnPlacementFields } from '../policies'

/** Whether to ask Inventory to reserve the stock: always. */
export class ReserveOnPlacementHandler {
  static handle(_policy: ReserveOnPlacementFields): boolean {
    return true
  }
}
