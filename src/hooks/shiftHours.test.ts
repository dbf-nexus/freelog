import { describe, expect, it } from 'vitest'
import type { DayEntry } from '../types'
import { blockHours, calcTimeHours, hasLongNight } from './useCalculations'

const day = (start: string, end: string, breakMinutes = 0): DayEntry => ({ timeBlocks: [{ start, end }], breakMinutes, activityHours: {} })

describe('blockHours', () => {
  it.each([
    ['09:00', '17:00', 8],
    ['00:00', '08:00', 8],
    ['22:00', '02:00', 4],
    ['22:00', '00:00', 2],
    ['08:00', '08:00', 0],
    ['00:00', '00:00', 0],
    ['08:00', '', 0],
    ['', '17:00', 0],
    ['', '', 0],
    ['08:00', 'abc', 0],
  ])('%s to %s is %d', (start, end, hours) => {
    expect(blockHours({ start, end })).toBeCloseTo(hours, 10)
  })
})

describe('calcTimeHours over midnight', () => {
  it('takes the break off', () => {
    expect(calcTimeHours(day('22:00', '02:00', 30))).toBe(3.5)
  })

  it('is never below 0', () => {
    expect(calcTimeHours(day('23:30', '00:15', 60))).toBe(0)
  })
})

describe('hasLongNight', () => {
  it('marks a night shift above 12 hours', () => {
    expect(hasLongNight(day('17:00', '09:00'))).toBe(true)
    expect(hasLongNight(day('20:00', '08:01'))).toBe(true)
  })

  it('does not mark 12 hours, at any minute of the day', () => {
    for (let m = 720; m < 1440; m++) {
      const time = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
      expect(hasLongNight(day(time(m), time(m - 720))), time(m)).toBe(false)
    }
  })

  it('does not mark a normal night, a long day or a shift with one time', () => {
    expect(hasLongNight(day('22:00', '06:00'))).toBe(false)
    expect(hasLongNight(day('06:00', '22:00'))).toBe(false)
    expect(hasLongNight(day('17:00', ''))).toBe(false)
    expect(hasLongNight(day('', '09:00'))).toBe(false)
  })

  it('looks at every shift of the day', () => {
    const entry = day('08:00', '12:00')
    entry.timeBlocks.push({ start: '17:00', end: '09:00' })
    expect(hasLongNight(entry)).toBe(true)
  })
})
