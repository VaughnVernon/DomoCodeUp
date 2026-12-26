// Yours. CodeUp! created this file once, and never changes it.

import { randomUUID } from 'node:crypto'
import { Outcome } from 'domo-tactical'
import { PlaceOrder } from '../../model/commands'
import type { Catalog } from '../../model/handlers/ports'
import { Rejection } from '../../model/Order'
import type { Buyer, OrderedLine } from '../../model/values'

/** What the shopper's browser may say. A price or description from there is never accepted. */
export interface PlaceOrderRequest {
  readonly orderLines: readonly { readonly sku: string; readonly quantity: number }[]
}

/** Makes the Command from the request, with each product as the Catalog has it now. */
export class PlaceOrderRequestHandler {
  static async handle(buyer: Buyer, request: PlaceOrderRequest, catalog: Catalog): Promise<Outcome<Rejection, PlaceOrder>> {
    const orderLines: OrderedLine[] = []
    for (const { sku, quantity } of request.orderLines) {
      const product = await catalog.productOf(sku)
      if (!product) return Outcome.failure(new Rejection('The Catalog does not have that product.'))
      orderLines.push({ lineId: randomUUID(), sku: product.sku, description: product.description, priceInCents: product.price.cents, quantity })
    }
    return Outcome.success(new PlaceOrder(buyer, orderLines))
  }
}
