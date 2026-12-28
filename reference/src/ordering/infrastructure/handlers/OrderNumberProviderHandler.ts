// Yours. CodeUp! created this file once, and never changes it.

import type { OrderNumberProvider } from '../../model/services'
import type { OrderNumber } from '../../model/values'

/** Counts up, and never gives the same number twice, whichever process asks. A database sequence does this. */
export interface OrderSequence {
  next(): Promise<number>
}

/**
 * Harborline's own format, such as HQ799-3714-5580. Numbers in sequence can be guessed, which is harmless here: an Order is
 * found by its Order Id, and never by its number.
 */
export class OrderNumberProviderHandler implements OrderNumberProvider {
  constructor(private readonly sequence: OrderSequence) {}

  async nextOrderNumber(): Promise<OrderNumber> {
    const next = await this.sequence.next()
    if (!Number.isSafeInteger(next) || next < 1 || next > 99_999_999_999) throw new Error(`${next} can't be an order number.`)
    const digits = String(next).padStart(11, '0')
    return { value: `HQ${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` }
  }
}
