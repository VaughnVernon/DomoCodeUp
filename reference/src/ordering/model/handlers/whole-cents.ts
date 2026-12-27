// Yours. CodeUp! created this file once, and never changes it.

export const wholeCents = (cents: number): number => {
  if (!Number.isSafeInteger(cents)) throw new Error('Money is a whole number of cents.')
  return cents
}
