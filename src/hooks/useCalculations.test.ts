import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { DayEntry, DayMap, DayType } from '../types'
import { countWorkingDaysRemaining } from './useCalculations'

const entry = (dayType?: DayType): DayEntry => {
  const e: DayEntry = { timeBlocks: [{ start: '', end: '' }], breakMinutes: 0, activityHours: {} }
  if (dayType) e.dayType = dayType
  return e
}

/** The function as it was before F04, kept here to compare against. */
function before(year: number, month: number): number {
  const today = new Date()
  const ty = today.getFullYear()
  const tm = today.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  if (year < ty || (year === ty && month < tm)) return 0
  const startDay = year === ty && month === tm ? today.getDate() : 1
  let count = 0
  for (let d = startDay; d <= daysInMonth; d++) {
    const dow = new Date(year, month, d).getDay()
    if (dow !== 0 && dow !== 6) count++
  }
  return count
}

describe('countWorkingDaysRemaining', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // Thursday 10 December 2026, local time
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('December 2026 without marks has 16 working days left', () => {
    expect(countWorkingDaysRemaining(2026, 11)).toBe(16)
    expect(countWorkingDaysRemaining(2026, 11, {})).toBe(16)
  })
  it('leaves out a holiday and a day off', () => {
    const data: DayMap = { 25: entry('holiday'), 24: entry('dayoff') }
    expect(countWorkingDaysRemaining(2026, 11, data)).toBe(14)
  })
  it('ignores a day entry without a mark', () => {
    expect(countWorkingDaysRemaining(2026, 11, { 23: entry() })).toBe(16)
  })
  it('a mark on a Saturday changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, { 12: entry('holiday') })).toBe(16)
  })
  it('a mark on today leaves today out', () => {
    expect(countWorkingDaysRemaining(2026, 11, { 10: entry('dayoff') })).toBe(15)
  })
  it('a mark before today changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, { 9: entry('holiday') })).toBe(16)
  })
  it('ignores an unknown type', () => {
    const data = { 25: { ...entry(), dayType: 'sick' } } as unknown as DayMap
    expect(countWorkingDaysRemaining(2026, 11, data)).toBe(16)
  })
  it('a past month is still 0', () => {
    expect(countWorkingDaysRemaining(2026, 10)).toBe(0)
    expect(countWorkingDaysRemaining(2026, 10, { 2: entry('holiday') })).toBe(0)
    expect(countWorkingDaysRemaining(2025, 11)).toBe(0)
  })
  it('January 2027 has 21 working days left, 20 with day 1 a holiday', () => {
    expect(countWorkingDaysRemaining(2027, 0)).toBe(21)
    expect(countWorkingDaysRemaining(2027, 0, { 1: entry('holiday') })).toBe(20)
  })
  it('without monthData equals the function before F04', () => {
    for (const [y, m] of [[2026, 10], [2026, 11], [2027, 0], [2027, 1], [2025, 5]]) {
      expect(countWorkingDaysRemaining(y, m)).toBe(before(y, m))
    }
  })
})
