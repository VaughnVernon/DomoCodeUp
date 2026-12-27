// Yours. CodeUp! created this file once, and never changes it.

import type { OrderPricing } from '../../../src/ordering/model/services'
import { Money, type Product, type RequestedLine } from '../../../src/ordering/model/values'

const PRODUCTS: readonly Product[] = [
  { sku: 'book-iddd', description: 'Implementing Domain-Driven Design', price: new Money(3999) },
  { sku: 'tote-bag', description: 'Harborline tote bag', price: new Money(414) },
]

/** What Order Pricing answers in the tests: always the Catalog's official prices. */
export class OrderPricingStandIn implements OrderPricing {
  async confirmPricing(orderLines: readonly RequestedLine[]): Promise<readonly Product[]> {
    return PRODUCTS.filter(({ sku }) => orderLines.some((line) => line.sku === sku))
  }
}
