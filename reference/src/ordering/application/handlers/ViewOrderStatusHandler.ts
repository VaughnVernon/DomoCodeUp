// Yours. CodeUp! created this file once, and never changes it.

import type { Buyer } from '../../model/values'
import type { OrderStatusView } from '../../model/views'

/** What this shopper may see: their own order. Undefined for anyone else's, as for one that does not exist. */
export class ViewOrderStatusHandler {
  static handle(buyer: Buyer, view: OrderStatusView | undefined): OrderStatusView | undefined {
    return view?.buyer.id === buyer.id ? view : undefined
  }
}
