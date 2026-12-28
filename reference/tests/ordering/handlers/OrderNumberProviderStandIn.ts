// Yours. CodeUp! created this file once, and never changes it.

import type { OrderNumberProvider } from '../../../src/ordering/model/services'
import type { OrderNumber } from '../../../src/ordering/model/values'

/** What Order Number Provider answers in the tests: always the number that the scenarios have. */
export class OrderNumberProviderStandIn implements OrderNumberProvider {
  async nextOrderNumber(): Promise<OrderNumber> {
    return { value: 'HQ799-3714-5580' }
  }
}
