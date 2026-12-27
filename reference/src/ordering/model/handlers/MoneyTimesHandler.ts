// Yours. CodeUp! created this file once, and never changes it.

import { Money } from '../values'
import { wholeCents } from './whole-cents'

export class MoneyTimesHandler {
  static handle(money: Money, quantity: number): Money {
    return new Money(wholeCents(money.cents * quantity))
  }
}
