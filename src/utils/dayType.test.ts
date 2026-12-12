import { describe, it, expect } from 'vitest'
import type { DayEntry } from '../types'
import { DAY_TYPE_LABEL, EXTRA_WORKDAY_LABEL, WORKING_SHARE, dayTypeOf, isExtraWorkday, isFullDayOff, withDayType } from './dayType'

const day = (): DayEntry => ({
  timeBlocks: [{ start: '09:00', end: '12:30' }],
  breakMinutes: 0,
  activityHours: { a1: 3.5 },
})

const raw = (dayType: unknown) => ({ ...day(), dayType }) as unknown as DayEntry

describe('DAY_TYPE_LABEL', () => {
  it('has the three fixed labels', () => {
    expect(DAY_TYPE_LABEL).toEqual({ holiday: 'Holiday', dayoff: 'Day off', halfday: 'Half day off' })
  })
})

describe('WORKING_SHARE', () => {
  it('is 0 for a holiday and a day off and 0.5 for a half day off', () => {
    expect(WORKING_SHARE).toEqual({ holiday: 0, dayoff: 0, halfday: 0.5 })
  })
})

describe('isFullDayOff', () => {
  it('is true for holiday and dayoff', () => {
    expect(isFullDayOff('holiday')).toBe(true)
    expect(isFullDayOff('dayoff')).toBe(true)
  })
  it('is false for halfday and undefined', () => {
    expect(isFullDayOff('halfday')).toBe(false)
    expect(isFullDayOff(undefined)).toBe(false)
  })
})

describe('dayTypeOf', () => {
  it('returns halfday', () => {
    expect(dayTypeOf({ ...day(), dayType: 'halfday' })).toBe('halfday')
  })
  it('returns holiday', () => {
    expect(dayTypeOf({ ...day(), dayType: 'holiday' })).toBe('holiday')
  })
  it('returns dayoff', () => {
    expect(dayTypeOf({ ...day(), dayType: 'dayoff' })).toBe('dayoff')
  })
  it('returns undefined for a missing type', () => {
    expect(dayTypeOf(day())).toBeUndefined()
  })
  it('returns undefined for an unknown string', () => {
    expect(dayTypeOf(raw('sick'))).toBeUndefined()
  })
  it('returns undefined for a number', () => {
    expect(dayTypeOf(raw(7))).toBeUndefined()
  })
  it('returns undefined for null as the field', () => {
    expect(dayTypeOf(raw(null))).toBeUndefined()
  })
  it('returns undefined for null as the entry', () => {
    expect(dayTypeOf(null as unknown as DayEntry)).toBeUndefined()
  })
  it('returns undefined for undefined as the entry', () => {
    expect(dayTypeOf(undefined)).toBeUndefined()
  })
})

describe('withDayType', () => {
  it('sets halfday', () => {
    expect(withDayType(day(), 'halfday')).toEqual({ ...day(), dayType: 'halfday' })
  })
  it('sets the type', () => {
    const r = withDayType(day(), 'holiday')
    expect(r).toEqual({ ...day(), dayType: 'holiday' })
  })
  it('replaces the type', () => {
    const r = withDayType({ ...day(), dayType: 'holiday' }, 'dayoff')
    expect(r.dayType).toBe('dayoff')
  })
  it('removes the key when the type is undefined', () => {
    const r = withDayType({ ...day(), dayType: 'dayoff' }, undefined)
    expect('dayType' in r).toBe(false)
    expect(r).toEqual(day())
  })
  it('does not change the input object', () => {
    const input: DayEntry = { ...day(), dayType: 'holiday' }
    const before = JSON.parse(JSON.stringify(input))
    const set = withDayType(input, 'dayoff')
    const removed = withDayType(input, undefined)
    expect(input).toEqual(before)
    expect(input.dayType).toBe('holiday')
    expect(set).not.toBe(input)
    expect(removed).not.toBe(input)
  })
})

describe('extra working day', () => {
  it('has the fixed label Extra working day', () => {
    expect(EXTRA_WORKDAY_LABEL).toBe('Extra working day')
  })
  it('isExtraWorkday is true only for the stored value workday', () => {
    expect(isExtraWorkday(raw('workday'))).toBe(true)
    expect(isExtraWorkday(raw('holiday'))).toBe(false)
    expect(isExtraWorkday(raw('halfday'))).toBe(false)
    expect(isExtraWorkday(day())).toBe(false)
    expect(isExtraWorkday(raw(null))).toBe(false)
    expect(isExtraWorkday(raw('Workday'))).toBe(false)
    expect(isExtraWorkday(null as unknown as DayEntry)).toBe(false)
    expect(isExtraWorkday(undefined)).toBe(false)
  })
  it('dayTypeOf returns undefined for workday', () => {
    expect(dayTypeOf(raw('workday'))).toBeUndefined()
  })
  it('withDayType sets workday and removes it with undefined', () => {
    const set = withDayType(day(), 'workday')
    expect(set).toEqual({ ...day(), dayType: 'workday' })
    const removed = withDayType(set, undefined)
    expect('dayType' in removed).toBe(false)
    expect(removed).toEqual(day())
  })
})
