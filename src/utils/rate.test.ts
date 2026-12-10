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
  })
})

describe('formatUsd', () => {
  it('formats US dollars', () => {
    expect(formatUsd(96.88)).toBe('$96.88')
    expect(formatUsd(77500)).toBe('$77,500.00')
    expect(formatUsd(0)).toBe('$0.00')
  })
})
