export const MIN_RATE = 0.01
export const MAX_RATE = 10000

/** A valid rate (finite, 0.01 to 10,000) rounded to two decimals, or undefined. */
export function parseHourlyRate(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
  const rounded = Math.round(v * 100) / 100
  if (rounded < MIN_RATE || rounded > MAX_RATE) return undefined
  return rounded
}

/** hours × rate in US dollars, rounded to whole cents, half a cent up. Both carry at most two decimals. */
export function earnings(hours: number, rate: number): number {
  const cents = Math.round(Math.round(hours * 100) * Math.round(rate * 100) / 100)
  return cents / 100
}

/** "$1,234.50" */
export function formatUsd(amount: number): string {
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
