import { describe, it, expect } from 'vitest'
import { parseHourlyRate, earnings, formatUsd } from './rate'

describe('parseHourlyRate', () => {
  it('accepts valid rates and rounds to two decimals', () => {
    expect(parseHourlyRate(12.5)).toBe(12.5)
    expect(parseHourlyRate(12.505)).toBe(12.51)
    expect(parseHourlyRate(0.01)).toBe(0.01)
    expect(parseHourlyRate(10000)).toBe(10000)
    expect(parseHourlyRate(10000.004)).toBe(10000)
  })
  it('refuses out of range values', () => {
    expect(parseHourlyRate(0.004)).toBeUndefined()
    expect(parseHourlyRate(0)).toBeUndefined()
    expect(parseHourlyRate(-5)).toBeUndefined()
    expect(parseHourlyRate(10000.01)).toBeUndefined()
  })
  it('refuses non-numbers', () => {
    expect(parseHourlyRate(NaN)).toBeUndefined()
    expect(parseHourlyRate(Infinity)).toBeUndefined()
    expect(parseHourlyRate('12.5')).toBeUndefined()
    expect(parseHourlyRate(null)).toBeUndefined()
    expect(parseHourlyRate(undefined)).toBeUndefined()
  })
})

describe('earnings', () => {
  it('multiplies and rounds to cents', () => {
    expect(earnings(7.75, 12.5)).toBe(96.88)
    expect(earnings(0, 12.5)).toBe(0)
    expect(earnings(160, 99.99)).toBe(15998.4)
    expect(earnings(10.5, 12.35)).toBe(129.68)
    expect(earnings(1.5, 12.35)).toBe(18.53)
    expect(earnings(0.5, 1.13)).toBe(0.57)
    expect(earnings(0.25, 12.1)).toBe(3.03)
    expect(earnings(8.75, 12.5)).toBe(109.38)
    expect(earnings(744, 10000)).toBe(7440000)
  })
  it('matches integer math for quarter hours and many rates', () => {
    const bad: string[] = []
    for (let i = 0; i <= 160; i++) {
      for (let j = 0; j <= 714; j++) {
        const hc = i * 25
        const rc = 1 + 7 * j
        const h = hc / 100
        const r = rc / 100
        const p = hc * rc
        const ref = (p - (p % 100)) / 100 + (p % 100 >= 50 ? 1 : 0)
        if (earnings(h, r) !== ref / 100) bad.push(`${h} x ${r}`)
      }
    }
    expect(bad).toEqual([])
  })
})

describe('formatUsd', () => {
  it('formats US dollars', () => {
    expect(formatUsd(96.88)).toBe('$96.88')
    expect(formatUsd(77500)).toBe('$77,500.00')
    expect(formatUsd(0)).toBe('$0.00')
  })
})
