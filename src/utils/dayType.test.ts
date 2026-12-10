import { describe, it, expect } from 'vitest'
import type { DayEntry } from '../types'
import { DAY_TYPE_LABEL, dayTypeOf, withDayType } from './dayType'

const day = (): DayEntry => ({
  timeBlocks: [{ start: '09:00', end: '12:30' }],
  breakMinutes: 0,
  activityHours: { a1: 3.5 },
})

const raw = (dayType: unknown) => ({ ...day(), dayType }) as unknown as DayEntry

describe('DAY_TYPE_LABEL', () => {
  it('has the two fixed labels', () => {
    expect(DAY_TYPE_LABEL).toEqual({ holiday: 'Holiday', dayoff: 'Day off' })
  })
})

describe('dayTypeOf', () => {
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
