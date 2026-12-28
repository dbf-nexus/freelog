import { describe, it, expect } from 'vitest'
import { timeOf, clockState, clockIn, clockOut, runningSinceYesterday } from './clock'
import type { DayEntry } from '../types'

const blk = (start: string, end: string) => ({ start, end })
const entry = (...b: { start: string; end: string }[]): DayEntry => ({
  timeBlocks: b,
  breakMinutes: 0,
  activityHours: {},
})

describe('timeOf', () => {
  it('drops seconds', () => expect(timeOf(new Date(2026, 11, 10, 9, 5, 59))).toBe('09:05'))
  it('pads midnight', () => expect(timeOf(new Date(2026, 11, 10, 0, 0))).toBe('00:00'))
  it('handles the last minute', () => expect(timeOf(new Date(2026, 11, 10, 23, 59))).toBe('23:59'))
})

describe('clockState', () => {
  it('is idle for no entry', () => expect(clockState(undefined, 1)).toEqual({ kind: 'idle', block: 0 }))
  it('is running with a start only', () =>
    expect(clockState(entry(blk('09:00', '')), 1)).toEqual({ kind: 'running', block: 0, start: '09:00' }))
  it('is full with start and end', () => expect(clockState(entry(blk('09:00', '17:00')), 1)).toEqual({ kind: 'full' }))
  it('is idle at shift 2', () =>
    expect(clockState(entry(blk('09:00', '12:00')), 2)).toEqual({ kind: 'idle', block: 1 }))
  it('is running at shift 2', () =>
    expect(clockState(entry(blk('09:00', '12:00'), blk('13:00', '')), 2)).toEqual({
      kind: 'running',
      block: 1,
      start: '13:00',
    }))
  it('is running at shift 2 when the first is empty', () =>
    expect(clockState(entry(blk('', ''), blk('13:00', '')), 2)).toEqual({ kind: 'running', block: 1, start: '13:00' }))
  it('skips a block with only an end', () => expect(clockState(entry(blk('', '17:00')), 1)).toEqual({ kind: 'full' }))
  it('counts only the first shifts blocks', () => {
    const e = entry(blk('09:00', '12:00'), blk('', ''), blk('', ''))
    expect(clockState(e, 1)).toEqual({ kind: 'full' })
    expect(clockState(e, 2)).toEqual({ kind: 'idle', block: 1 })
  })
})

describe('clockIn', () => {
  it('starts the first shift of a new day', () =>
    expect(clockIn(undefined, 2, '09:05')).toEqual({
      timeBlocks: [blk('09:05', ''), blk('', '')],
      breakMinutes: 0,
      activityHours: {},
    }))
  it('keeps the other fields', () => {
    const e: DayEntry = { ...entry(blk('', '')), breakMinutes: 30, activityHours: { a: 2 }, note: 'n', dayType: undefined }
    const r = clockIn(e, 1, '08:00')
    expect(r.breakMinutes).toBe(30)
    expect(r.activityHours).toEqual({ a: 2 })
    expect(r.note).toBe('n')
    const h: DayEntry = { ...entry(blk('', '')), dayType: 'holiday' }
    expect(clockIn(h, 1, '08:00').dayType).toBe('holiday')
  })
  it('does not change a running entry', () =>
    expect(clockIn(entry(blk('09:00', '')), 1, '10:00').timeBlocks).toEqual([blk('09:00', '')]))
  it('does not mutate its input', () => {
    const e = entry(blk('', ''))
    const copy = JSON.parse(JSON.stringify(e))
    clockIn(e, 1, '09:00')
    expect(e).toEqual(copy)
  })
})

describe('clockOut', () => {
  it('sets the end of the running block', () =>
    expect(clockOut(entry(blk('09:00', '')), 1, '17:32').timeBlocks).toEqual([blk('09:00', '17:32')]))
  it('returns the normalised copy when idle', () =>
    expect(clockOut(undefined, 1, '17:00')).toEqual({
      timeBlocks: [blk('', '')],
      breakMinutes: 0,
      activityHours: {},
    }))
  it('does not mutate its input', () => {
    const e = entry(blk('09:00', ''))
    const copy = JSON.parse(JSON.stringify(e))
    clockOut(e, 1, '10:00')
    expect(e).toEqual(copy)
  })
})

describe('a shift that is switched off', () => {
  const second = { start: '13:00', end: '17:00' }

  it('is kept by clockIn', () => {
    const day: DayEntry = { timeBlocks: [{ start: '', end: '' }, second], breakMinutes: 0, activityHours: {} }
    expect(clockIn(day, 1, '08:00').timeBlocks).toEqual([{ start: '08:00', end: '' }, second])
  })

  it('is kept by clockOut', () => {
    const day: DayEntry = { timeBlocks: [{ start: '08:00', end: '' }, second], breakMinutes: 0, activityHours: {} }
    expect(clockOut(day, 1, '12:00').timeBlocks).toEqual([{ start: '08:00', end: '12:00' }, second])
  })

  it('does not run and is not free', () => {
    const full = { start: '08:00', end: '12:00' }
    const day = (hidden: { start: string; end: string }): DayEntry => ({ timeBlocks: [full, hidden], breakMinutes: 0, activityHours: {} })
    expect(clockState(day({ start: '13:00', end: '' }), 1)).toEqual({ kind: 'full' })
    expect(clockState(day({ start: '', end: '' }), 1)).toEqual({ kind: 'full' })
  })
})

describe('runningSinceYesterday', () => {
  const evening = (start: string, end = ''): DayEntry => ({ timeBlocks: [{ start, end }], breakMinutes: 0, activityHours: {} })
  const at = (yesterday: DayEntry | undefined, time: string, today?: DayEntry, shifts = 1) => runningSinceYesterday(yesterday, today, shifts, time)

  it('finds a shift that runs over midnight', () => {
    expect(at(evening('22:00'), '02:00')).toEqual({ block: 0, start: '22:00' })
    expect(at(evening('22:00'), '00:00')).toEqual({ block: 0, start: '22:00' })
  })

  it('stops 12 hours after the start', () => {
    expect(at(evening('22:00'), '10:00')).toEqual({ block: 0, start: '22:00' })
    expect(at(evening('22:00'), '10:01')).toBeNull()
    expect(at(evening('17:00'), '08:00')).toBeNull()
  })

  it('gives null when nothing is running', () => {
    expect(at(undefined, '02:00')).toBeNull()
    expect(at(evening(''), '02:00')).toBeNull()
    expect(at(evening('18:00', '22:00'), '02:00')).toBeNull()
  })

  it('names the second shift, but not one that is switched off', () => {
    const two: DayEntry = { timeBlocks: [{ start: '08:00', end: '12:00' }, { start: '21:00', end: '' }], breakMinutes: 0, activityHours: {} }
    expect(at(two, '02:00', undefined, 2)).toEqual({ block: 1, start: '21:00' })
    expect(at(two, '02:00', undefined, 1)).toBeNull()
  })

  it('gives null once today has a start, also after it is finished', () => {
    expect(at(evening('21:00'), '08:45', evening('08:00'))).toBeNull()
    expect(at(evening('21:00'), '08:45', evening('08:00', '08:40'))).toBeNull()
    expect(at(evening('21:00'), '08:45', evening(''))).toEqual({ block: 0, start: '21:00' })
  })

  it('takes damaged days without throwing', () => {
    const damaged = [{}, null, { timeBlocks: null }, { timeBlocks: [null] }, evening(null as unknown as string), evening('25:00'), evening('9:00'), evening('abc')]
    for (const day of damaged) expect(at(day as unknown as DayEntry, '02:00')).toBeNull()
    for (const day of [{}, null, { timeBlocks: [null] }]) expect(at(evening('22:00'), '02:00', day as unknown as DayEntry)).toEqual({ block: 0, start: '22:00' })
  })
})
