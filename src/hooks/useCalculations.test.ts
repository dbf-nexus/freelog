import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { DayEntry, DayMap, DayType } from '../types'
import { countWorkingDays, countWorkingDaysRemaining } from './useCalculations'

const MON_FRI = [1, 2, 3, 4, 5]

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
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI)).toBe(16)
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, {})).toBe(16)
  })
  it('leaves out a holiday and a day off', () => {
    const data: DayMap = { 25: entry('holiday'), 24: entry('dayoff') }
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, data)).toBe(14)
  })
  it('ignores a day entry without a mark', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 23: entry() })).toBe(16)
  })
  it('a mark on a Saturday changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 12: entry('holiday') })).toBe(16)
  })
  it('a mark on today leaves today out', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 10: entry('dayoff') })).toBe(15)
  })
  it('a mark before today changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 9: entry('holiday') })).toBe(16)
  })
  describe('extra working day', () => {
    const extra = (): DayEntry => ({ ...entry(), dayType: 'workday' })
    it('on Saturday 12 gives 17', () => {
      expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 12: extra() })).toBe(17)
    })
    it('on Saturday 12 and Sunday 20 gives 18', () => {
      expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 12: extra(), 20: extra() })).toBe(18)
    })
    it('on Saturday 5, before today, gives 16', () => {
      expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 5: extra() })).toBe(16)
    })
    it('workday on Monday 14, a working day, gives 16', () => {
      expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 14: extra() })).toBe(16)
    })
    it('holiday on Saturday 12 gives 16', () => {
      expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 12: entry('holiday') })).toBe(16)
    })
  })
  it('a half day off on Monday 14 counts as half', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 14: entry('halfday') })).toBe(15.5)
  })
  it('a half day off today counts as half', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 10: entry('halfday') })).toBe(15.5)
  })
  it('a holiday on 25 and a half day off on 24 give 14.5', () => {
    const data: DayMap = { 25: entry('holiday'), 24: entry('halfday') }
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, data)).toBe(14.5)
  })
  it('a half day off on a Saturday changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 12: entry('halfday') })).toBe(16)
  })
  it('a half day off before today changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 9: entry('halfday') })).toBe(16)
  })
  it('ignores an unknown type', () => {
    const data = { 25: { ...entry(), dayType: 'sick' } } as unknown as DayMap
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, data)).toBe(16)
  })
  it('a past month is still 0', () => {
    expect(countWorkingDaysRemaining(2026, 10, MON_FRI)).toBe(0)
    expect(countWorkingDaysRemaining(2026, 10, MON_FRI, { 2: entry('holiday') })).toBe(0)
    expect(countWorkingDaysRemaining(2025, 11, MON_FRI)).toBe(0)
  })
  it('January 2027 has 21 working days left, 20 with day 1 a holiday', () => {
    expect(countWorkingDaysRemaining(2027, 0, MON_FRI)).toBe(21)
    expect(countWorkingDaysRemaining(2027, 0, MON_FRI, { 1: entry('holiday') })).toBe(20)
  })
  it('without monthData equals the function before F04', () => {
    for (const [y, m] of [[2026, 10], [2026, 11], [2027, 0], [2027, 1], [2025, 5]]) {
      expect(countWorkingDaysRemaining(y, m, MON_FRI)).toBe(before(y, m))
    }
  })
})

describe('countWorkingDaysRemaining with custom working days (F05)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // Thursday 10 December 2026, 09:00 local time
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('Monday to Saturday gives 19 working days left in December 2026', () => {
    expect(countWorkingDaysRemaining(2026, 11, [1, 2, 3, 4, 5, 6])).toBe(19)
  })
  it('Monday to Thursday gives 13', () => {
    expect(countWorkingDaysRemaining(2026, 11, [1, 2, 3, 4])).toBe(13)
  })
  it('Saturday only gives 3', () => {
    expect(countWorkingDaysRemaining(2026, 11, [6])).toBe(3)
  })
  it('a mark on Saturday 19 with Monday to Saturday gives 18', () => {
    expect(countWorkingDaysRemaining(2026, 11, [1, 2, 3, 4, 5, 6], { 19: entry('holiday') })).toBe(18)
  })
  it('a mark on Saturday 19 with Monday to Friday changes nothing', () => {
    expect(countWorkingDaysRemaining(2026, 11, MON_FRI, { 19: entry('holiday') })).toBe(16)
  })
})

describe('countWorkingDays (F05)', () => {
  it('December 2026 has 23 Monday to Friday days and 27 Monday to Saturday days', () => {
    expect(countWorkingDays(2026, 11, MON_FRI)).toBe(23)
    expect(countWorkingDays(2026, 11, [1, 2, 3, 4, 5, 6])).toBe(27)
  })
})
