import { describe, it, expect } from 'vitest'
import type { DayEntry } from '../types'
import { DEFAULT_WORKING_DAYS, isWorkDate, isWorkingDay, parseWorkingDays, workingDaysOf } from './workingDays'

describe('parseWorkingDays', () => {
  it('accepts Monday to Friday', () => {
    expect(parseWorkingDays([1, 2, 3, 4, 5])).toEqual([1, 2, 3, 4, 5])
  })
  it('sorts [4,0,1] to [0,1,4] and leaves the input array unchanged', () => {
    const input = [4, 0, 1]
    const out = parseWorkingDays(input)
    expect(out).toEqual([0, 1, 4])
    expect(input).toEqual([4, 0, 1])
    expect(out).not.toBe(input)
  })
  it('accepts all seven days', () => {
    expect(parseWorkingDays([0, 1, 2, 3, 4, 5, 6])).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('returns a new array for an already sorted list', () => {
    const input = [1, 2, 3, 4, 5]
    expect(parseWorkingDays(input)).not.toBe(input)
  })
  it('rejects an empty list', () => expect(parseWorkingDays([])).toBeUndefined())
  it('rejects 7', () => expect(parseWorkingDays([7])).toBeUndefined())
  it('rejects -1', () => expect(parseWorkingDays([-1])).toBeUndefined())
  it('rejects a duplicate', () => expect(parseWorkingDays([1, 1])).toBeUndefined())
  it('rejects 1.5', () => expect(parseWorkingDays([1.5])).toBeUndefined())
  it('rejects a string', () => expect(parseWorkingDays('1,2')).toBeUndefined())
  it('rejects null', () => expect(parseWorkingDays(null)).toBeUndefined())
  it('rejects undefined', () => expect(parseWorkingDays(undefined)).toBeUndefined())
})

describe('workingDaysOf', () => {
  it('no settings gives Monday to Friday', () => {
    expect(workingDaysOf(null)).toEqual([1, 2, 3, 4, 5])
    expect(workingDaysOf(undefined)).toEqual([1, 2, 3, 4, 5])
  })
  it('settings without the field give Monday to Friday', () => {
    expect(workingDaysOf({})).toEqual([1, 2, 3, 4, 5])
  })
  it('a valid list is returned sorted', () => {
    expect(workingDaysOf({ workingDays: [4, 3, 2, 1, 0] })).toEqual([0, 1, 2, 3, 4])
  })
  it('an invalid list gives Monday to Friday', () => {
    expect(workingDaysOf({ workingDays: [9] })).toEqual([1, 2, 3, 4, 5])
    expect(workingDaysOf({ workingDays: [] })).toEqual([1, 2, 3, 4, 5])
  })
  it('the default is a copy, not the constant', () => {
    const days = workingDaysOf(null)
    days.push(6)
    expect(DEFAULT_WORKING_DAYS).toEqual([1, 2, 3, 4, 5])
  })
})

describe('isWorkingDay', () => {
  it('Saturday 12 December 2026 is not a working day with the default list', () => {
    expect(isWorkingDay(DEFAULT_WORKING_DAYS, 2026, 11, 12)).toBe(false)
  })
  it('Saturday 12 December 2026 is a working day with Monday to Saturday', () => {
    expect(isWorkingDay([1, 2, 3, 4, 5, 6], 2026, 11, 12)).toBe(true)
  })
  it('Friday 11 December 2026 is a working day with the default list', () => {
    expect(isWorkingDay(DEFAULT_WORKING_DAYS, 2026, 11, 11)).toBe(true)
  })
})

describe('isWorkDate', () => {
  const e = (dayType?: string): DayEntry =>
    ({ timeBlocks: [], breakMinutes: 0, activityHours: {}, ...(dayType ? { dayType } : {}) }) as unknown as DayEntry
  it('Saturday 12 December 2026 is not worked without an entry', () => {
    expect(isWorkDate(DEFAULT_WORKING_DAYS, 2026, 11, 12, undefined)).toBe(false)
  })
  it('Saturday 12 December 2026 is worked with dayType workday', () => {
    expect(isWorkDate(DEFAULT_WORKING_DAYS, 2026, 11, 12, e('workday'))).toBe(true)
  })
  it('Saturday 12 December 2026 is not worked with dayType holiday', () => {
    expect(isWorkDate(DEFAULT_WORKING_DAYS, 2026, 11, 12, e('holiday'))).toBe(false)
  })
  it('Monday 14 December 2026 is worked with no entry, workday or holiday (marks are read elsewhere)', () => {
    expect(isWorkDate(DEFAULT_WORKING_DAYS, 2026, 11, 14, undefined)).toBe(true)
    expect(isWorkDate(DEFAULT_WORKING_DAYS, 2026, 11, 14, e('workday'))).toBe(true)
    expect(isWorkDate(DEFAULT_WORKING_DAYS, 2026, 11, 14, e('holiday'))).toBe(true)
  })
})
