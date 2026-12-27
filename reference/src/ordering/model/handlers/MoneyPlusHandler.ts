// Yours. CodeUp! created this file once, and never changes it.

import { Money } from '../values'
import { wholeCents } from './whole-cents'

export class MoneyPlusHandler {
  static handle(money: Money, other: Money): Money {
    return new Money(wholeCents(money.cents + other.cents))
  }
}
