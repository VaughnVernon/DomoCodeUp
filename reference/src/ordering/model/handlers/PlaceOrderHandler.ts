// Yours. CodeUp! created this file once, and never changes it.

import type { PlaceOrder } from '../commands'
import { OrderPlaced, OrderRejected } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderNumberProvider, OrderPricing } from '../services'
import { OrderStatus, type OrderId, type OrderLine, type OrderState, type PriceDifference } from '../values'
import { asked, ordered } from './order-line'

/** Place Order does not carry the Order's id, which is new, so it is given. */
export class PlaceOrderHandler {
  static async handle(
    order: OrderState | undefined,
    orderId: OrderId,
    { buyer, orderLines }: PlaceOrder,
    orderNumberProvider: OrderNumberProvider,
    orderPricing: OrderPricing,
  ): Promise<OrderResult> {
    if (order) return ignored()
    if (orderLines.length === 0) return refused('An order has at least one line.')
    // A negative quantity would lower the total.
    if (!orderLines.every(({ quantity }) => Number.isSafeInteger(quantity) && quantity >= 1))
      return refused('A quantity is a whole number of at least one.')

    const products = new Map((await orderPricing.confirmPricing(orderLines)).map((product) => [product.sku, product]))
    const lines: OrderLine[] = []
    // By SKU and price, since two lines for one product can differ only if the request was altered.
    const differences = new Map<string, PriceDifference>()
    for (const line of orderLines) {
      const product = products.get(line.sku)
      if (!product) return refused('The Catalog does not have that product.')
      lines.push(asked(line, product))
      const { sku, assumedPriceInCents } = line
      const officialPriceInCents = product.price.cents
      if (assumedPriceInCents !== officialPriceInCents)
        differences.set(`${sku} ${assumedPriceInCents}`, { sku, assumedPriceInCents, officialPriceInCents })
    }

    const total = lines.map((line) => line.total()).reduce((sum, total) => sum.plus(total))
    const state = (stage: 'Placed' | 'Rejected'): OrderState => ({
      orderId,
      buyer,
      status: new OrderStatus(stage, [stage]),
      orderLines: lines,
      total,
    })
    // Whether the price changed or the request was altered, the answer is the same: here is the price now.
    if (differences.size) return accepted(state('Rejected'), new OrderRejected(orderId.value, buyer.id, [...differences.values()]))

    // Only now, so that a rejected order uses no number.
    const orderNumber = await orderNumberProvider.nextOrderNumber()
    const placed = new OrderPlaced(orderId.value, orderNumber.value, buyer.id, lines.map(ordered), total.cents)
    return accepted({ ...state('Placed'), orderNumber }, placed)
  }
}
