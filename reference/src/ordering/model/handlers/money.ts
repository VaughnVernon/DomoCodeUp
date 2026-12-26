
import type { Money } from '../values'

/** Whole cents only. */
const money = (cents: number): Money => {
  if (!Number.isSafeInteger(cents)) throw new Error('Money is a whole number of cents.')
  return { cents }
}

export const times = ({ cents }: Money, quantity: number): Money => money(cents * quantity)

export const sum = (amounts: readonly Money[]): Money => amounts.reduce((total, { cents }) => money(total.cents + cents), money(0))
