// Yours. CodeUp! created this file once, and never changes it.

import type { OrderPricing } from '../../model/services'
import { Money, type Product, type RequestedLine } from '../../model/values'

/** The Catalog's View of one product's price, as its query answers with it. The Catalog's language, not Ordering's. */
export interface ProductPricingView {
  readonly sku: string
  readonly description: string
  readonly priceInCents: number
}

/** The query that Ordering sends to the Catalog, however it is sent. A SKU that the Catalog doesn't have has no View. */
export interface Catalog {
  getProductsPricing(skus: readonly string[]): Promise<readonly ProductPricingView[]>
}

/** Asks the Catalog once for all of an order's products, and translates each View into Ordering's Product. */
export class OrderPricingHandler implements OrderPricing {
  constructor(private readonly catalog: Catalog) {}

  async confirmPricing(orderLines: readonly RequestedLine[]): Promise<readonly Product[]> {
    const views = await this.catalog.getProductsPricing([...new Set(orderLines.map(({ sku }) => sku))])
    return views.map(({ sku, description, priceInCents }) => ({ sku, description, price: new Money(priceInCents) }))
  }
}
