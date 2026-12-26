import type { MoneyFields } from '../generated/values'

/** An amount in whole cents. */
export class Money implements MoneyFields {
  static readonly ZERO = new Money(0)

  readonly cents: number

  constructor(cents: number) {
    if (!Number.isSafeInteger(cents)) throw new Error('Money is a whole number of cents.')
    this.cents = cents
  }

  static of({ cents }: MoneyFields): Money {
    return new Money(cents)
  }

  plus(other: MoneyFields): Money {
    return new Money(this.cents + other.cents)
  }

  times(quantity: number): Money {
    return new Money(this.cents * quantity)
  }
}
