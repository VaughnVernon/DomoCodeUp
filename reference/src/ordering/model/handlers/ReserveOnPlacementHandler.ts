// Yours. CodeUp! created this file once, and never changes it.

import type { OrderPlaced } from '../events'
import type { Inventory } from './ports'

export class ReserveOnPlacementHandler {
  static async handle({ orderNumber, orderLines }: OrderPlaced, inventory: Inventory): Promise<void> {
    await inventory.reserve(
      { value: orderNumber },
      orderLines.map(({ lineId, sku, quantity }) => ({ lineId, sku, quantity })),
    )
  }
}
