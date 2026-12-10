export const MIN_RATE = 0.01
export const MAX_RATE = 10000

/** A valid rate (finite, 0.01 to 10,000) rounded to two decimals, or undefined. */
export function parseHourlyRate(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
  const rounded = Math.round(v * 100) / 100
  if (rounded < MIN_RATE || rounded > MAX_RATE) return undefined
  return rounded
}

/** hours × rate, rounded to cents. */
export function earnings(hours: number, rate: number): number {
  return Math.round(hours * rate * 100) / 100
}

/** "$1,234.50" */
export function formatUsd(amount: number): string {
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
