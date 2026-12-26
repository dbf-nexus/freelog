import { describe, it, expect, vi } from 'vitest'
import type { DayEntry, Flextime, MonthData } from '../types'
import { calcTimeHours } from '../hooks/useCalculations'
import { parseFlextime, parseBalance, formatBalance, workedMinutes, dueShare, flextimeOf } from './flextime'

// Before any date is made: the days of a clock change differ by time zone
vi.stubEnv('TZ', 'Asia/Beirut')

const WEEK = [1, 2, 3, 4, 5]
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

const account = (o: Partial<Flextime> = {}): Flextime => ({
  enabled: true,
  hoursPerWeek: 40,
  startDate: '2026-12-07',
  openingMinutes: 0,
  ...o,
})
const entry = (start: string, end: string, o: Partial<DayEntry> = {}): DayEntry => ({
  timeBlocks: [{ start, end }],
  breakMinutes: 0,
  activityHours: {},
  ...o,
})
const raw = (v: unknown) => v as DayEntry

/** Days by "YYYY-MM-DD" as the app stores them: year, month 0 to 11, day. */
function store(days: Record<string, DayEntry>) {
  const years: Record<number, Record<number, Record<number, DayEntry>>> = {}
  for (const [date, e] of Object.entries(days)) {
    const [y, m, d] = date.split('-').map(Number)
    ;((years[y] ??= {})[m - 1] ??= {})[d] = e
  }
  return (year: number): MonthData => years[year] ?? {}
}

/** Thursday 10 December 2026, 9:00. */
const NOW = new Date(2026, 11, 10, 9)
const DEC = [2026, 11] as const

function view(
  o: Partial<Flextime>,
  days: Record<string, DayEntry> = {},
  [year, month]: readonly [number, number] = DEC,
  now = NOW,
  workingDays = WEEK,
) {
  return flextimeOf(account(o), workingDays, store(days), year, month, now)
}

it('runs in the time zone of Beirut', () => {
  // The clock goes forward at midnight there: 28 March 2027 has no 0:00
  expect(new Date(2027, 2, 28).getHours()).toBe(1)
})

describe('parseFlextime', () => {
  it('gives a new object with the four keys only', () => {
    const v = { ...account(), limit: 5 }
    const out = parseFlextime(v)
    expect(out).toStrictEqual(account())
    expect(out).not.toBe(v)
  })
  it('rounds the hours to two decimals before it checks them', () => {
    expect(parseFlextime(account({ hoursPerWeek: 36.6666 }))?.hoursPerWeek).toBe(36.67)
    expect(parseFlextime(account({ hoursPerWeek: 0.996 }))?.hoursPerWeek).toBe(1)
    expect(parseFlextime(account({ hoursPerWeek: 80.004 }))?.hoursPerWeek).toBe(80)
  })
  it('takes the edges', () => {
    for (const o of [
      { hoursPerWeek: 1 },
      { hoursPerWeek: 80 },
      { startDate: '2000-01-01' },
      { startDate: '2100-12-31' },
      { startDate: '2028-02-29' },
      { openingMinutes: 600000 },
      { openingMinutes: -600000 },
      { enabled: false },
    ]) {
      expect(parseFlextime(account(o)), JSON.stringify(o)).toStrictEqual(account(o))
    }
  })
  it('refuses everything else', () => {
    for (const bad of [undefined, null, 1, 'x', [], {}]) expect(parseFlextime(bad)).toBeUndefined()
    for (const o of [
      { enabled: 1 },
      { enabled: undefined },
      { hoursPerWeek: '40' },
      { hoursPerWeek: NaN },
      { hoursPerWeek: Infinity },
      { hoursPerWeek: 0.99 },
      { hoursPerWeek: 80.01 },
      { startDate: '' },
      { startDate: 20261207 },
      { startDate: '2026-2-3' },
      { startDate: '2026-02-30' },
      { startDate: '2027-02-29' },
      { startDate: '2026-13-01' },
      { startDate: '1999-12-31' },
      { startDate: '2101-01-01' },
      { openingMinutes: 1.5 },
      { openingMinutes: '0' },
      { openingMinutes: 600001 },
      { openingMinutes: -600001 },
    ]) {
      expect(parseFlextime({ ...account(), ...o }), JSON.stringify(o)).toBeUndefined()
    }
  })
})

describe('parseBalance', () => {
  it.each([
    ['', 0],
    ['   ', 0],
    ['0:00', 0],
    ['-0:00', 0],
    ['12:30', 750],
    [' +12:30 ', 750],
    ['-2:00', -120],
    ['\u22122:00', -120],
    ['12.5', 750],
    ['12,5', 750],
    ['-12,5', -750],
    ['7.33', 440],
    ['8', 480],
    ['10000:00', 600000],
    ['-10000', -600000],
  ])('reads %j as %d minutes', (text, minutes) => {
    expect(parseBalance(text)).toBe(minutes)
  })
  it.each(['abc', '-', '+', '12:5', '12:60', '12:', ':30', '1:2:3', '--2:00', '- 2:00', '1.', '.5', '1e3', '10000:01', '10000.5'])(
    'refuses %j',
    text => {
      expect(parseBalance(text)).toBeUndefined()
    },
  )
})

describe('formatBalance', () => {
  it.each([
    [750, '+12:30'],
    [-120, '-2:00'],
    [0, '0:00'],
    [-0, '0:00'],
    [5, '+0:05'],
    [-5, '-0:05'],
    [-74070, '-1234:30'],
  ])('writes %d as %s', (minutes, text) => {
    expect(formatBalance(minutes)).toBe(text)
  })
  it('is read back by parseBalance', () => {
    for (const m of [0, 1, -1, 59, 60, -61, 750, -74070]) expect(parseBalance(formatBalance(m))).toBe(m)
  })
})

describe('workedMinutes', () => {
  it('reads an entry as calcTimeHours does, within its rounding', () => {
    for (const e of [
      entry('08:00', '15:20'),
      entry('08:01', '16:18', { breakMinutes: 7 }),
      entry('00:00', '08:00'),
      entry('08:00', ''),
      entry('', '08:00'),
      entry('', ''),
      entry('22:00', '06:00'),
      entry('08:00', '09:00', { breakMinutes: 90 }),
      { ...entry('08:00', '12:10'), timeBlocks: [{ start: '08:00', end: '12:10' }, { start: '13:00', end: '17:25' }] },
    ]) {
      expect(Math.abs(workedMinutes(e) - calcTimeHours(e) * 60), JSON.stringify(e)).toBeLessThan(0.6)
    }
    expect(workedMinutes(entry('08:00', '15:20'))).toBe(440)
  })
  it('counts a shift over midnight and not a shift with one time', () => {
    expect(workedMinutes(entry('22:00', '06:00', { breakMinutes: 30 }))).toBe(450)
    expect(workedMinutes(entry('', '17:00'))).toBe(0)
    expect(workedMinutes(entry('08:00', ''))).toBe(0)
    expect(workedMinutes(entry('08:00', 'abc'))).toBe(0)
  })
  it('keeps the hours of a night shift on 31 December in the old year', () => {
    const days = { '2026-12-31': entry('22:00', '06:00') }
    const o = { startDate: '2026-12-31' }
    const now = new Date(2027, 0, 2, 9)
    const at = (year: number, month: number) => flextimeOf(account(o), [0], store(days), year, month, now)
    expect(at(2026, 11)).toMatchObject({ kind: 'counting', monthChange: 480 })
    expect(at(2027, 0)).toMatchObject({ kind: 'counting', balance: 480, monthChange: 0 })
  })
  it('gives 0 for a missing or a damaged entry', () => {
    const ok = entry('08:00', '16:00')
    for (const bad of [
      undefined,
      null,
      5,
      {},
      { ...ok, timeBlocks: undefined },
      { ...ok, timeBlocks: 'x' },
      { ...ok, timeBlocks: [null] },
      { ...ok, timeBlocks: [{ start: 8, end: 16 }] },
      { ...ok, breakMinutes: undefined },
      { ...ok, breakMinutes: NaN },
      { ...ok, breakMinutes: '30' },
    ]) {
      expect(workedMinutes(raw(bad)), JSON.stringify(bad)).toBe(0)
    }
  })
})

describe('dueShare', () => {
  it('is 1, 0.5 or 0 on a working weekday and 0 on any other', () => {
    const on = (day: number, dayType?: DayEntry['dayType']) =>
      dueShare(WEEK, 2026, 11, day, dayType ? entry('', '', { dayType }) : undefined)
    expect([on(9), on(9, 'halfday'), on(9, 'dayoff'), on(9, 'holiday')]).toEqual([1, 0.5, 0, 0])
    expect([on(5), on(5, 'workday')]).toEqual([0, 0])
  })
})

describe('flextimeOf', () => {
  it('waits when the start date is today or later in the month in view', () => {
    expect(view({ startDate: '2026-12-10', openingMinutes: 60 })).toEqual({ kind: 'waiting', balance: 60 })
    expect(view({ startDate: '2026-12-20', openingMinutes: -90 })).toEqual({ kind: 'waiting', balance: -90 })
    expect(view({ startDate: '2027-02-10' }, {}, [2027, 1])).toEqual({ kind: 'waiting', balance: 0 })
  })
  it('has no balance in a month that ended before the start date', () => {
    expect(view({ startDate: '2027-02-01' })).toEqual({ kind: 'before' })
    expect(view({ startDate: '2026-12-01' }, {}, [2026, 10])).toEqual({ kind: 'before' })
  })
  it.each([
    ['nine hours', entry('08:00', '17:00'), 60],
    ['six hours', entry('08:00', '14:00'), -120],
    ['no entry', undefined, -480],
    ['a holiday', entry('', '', { dayType: 'holiday' }), 0],
    ['a day off', entry('', '', { dayType: 'dayoff' }), 0],
    ['a half day off with 4 hours', entry('08:00', '12:00', { dayType: 'halfday' }), 0],
    ['a holiday with 2 hours', entry('08:00', '10:00', { dayType: 'holiday' }), 120],
    ['a damaged day', raw({ timeBlocks: null }), -480],
  ])('counts yesterday as the first day: %s', (_, e, change) => {
    const days: Record<string, DayEntry> = e ? { '2026-12-09': e } : {}
    expect(view({ startDate: '2026-12-09' }, days)).toEqual({
      kind: 'counting',
      balance: change,
      monthChange: change,
      asOf: new Date(2026, 11, 9),
    })
  })
  it('counts every hour of a Saturday as plus, extra working day or not', () => {
    for (const dayType of ['workday', undefined] as const) {
      const days = { '2026-12-05': entry('08:00', '12:00', dayType ? { dayType } : {}) }
      const sunday = new Date(2026, 11, 6, 9)
      expect(view({ startDate: '2026-12-05' }, days, DEC, sunday)).toMatchObject({ balance: 240 })
    }
  })
  it('counts neither today nor a day before the start date', () => {
    const days = { '2026-12-08': entry('08:00', '20:00'), '2026-12-10': entry('08:00', '20:00') }
    expect(view({ startDate: '2026-12-09' }, days)).toMatchObject({ balance: -480 })
  })
  it('adds the opening balance to the balance only', () => {
    expect(view({ startDate: '2026-12-09', openingMinutes: -90 })).toMatchObject({ balance: -570, monthChange: -480 })
  })
  it('stands for the last day of a past month and for yesterday otherwise', () => {
    const o = { startDate: '2026-11-30' }
    expect(view(o, {}, [2026, 10])).toEqual({ kind: 'counting', balance: -480, monthChange: -480, asOf: new Date(2026, 10, 30) })
    expect(view(o)).toEqual({ kind: 'counting', balance: -3840, monthChange: -3360, asOf: new Date(2026, 11, 9) })
    const later = view(o, {}, [2027, 0])
    expect(later).toEqual({ kind: 'counting', balance: -3840, monthChange: 0, asOf: new Date(2026, 11, 9) })
  })
  it('has no change of the month on its first day', () => {
    const first = new Date(2026, 11, 1, 9)
    expect(view({ startDate: '2026-11-30' }, {}, DEC, first)).toEqual({
      kind: 'counting',
      balance: -480,
      monthChange: 0,
      asOf: new Date(2026, 10, 30),
    })
  })
  it('counts the same all day long', () => {
    const o = { startDate: '2026-12-09' }
    for (const now of [new Date(2026, 11, 10, 0, 30), new Date(2026, 11, 10, 23, 30)]) {
      expect(view(o, {}, DEC, now)).toMatchObject({ balance: -480, asOf: new Date(2026, 11, 9) })
    }
  })
  it('runs on over the new year, reads each year once, and takes a year without data', () => {
    const days = { '2026-12-31': entry('08:00', '18:00'), '2027-01-01': entry('08:00', '17:00') }
    const getYear = vi.fn(store(days))
    const now = new Date(2027, 0, 4, 9)
    expect(flextimeOf(account({ startDate: '2026-12-31' }), WEEK, getYear, 2027, 0, now)).toMatchObject({
      balance: 180,
      monthChange: 60,
    })
    expect(getYear.mock.calls).toEqual([[2026], [2027]])
    expect(view({ startDate: '2025-12-31' }, {}, [2026, 0])).toMatchObject({ balance: -23 * 480, monthChange: -22 * 480 })
  })
  it('counts each calendar day once when the clock changes', () => {
    const eight = (dates: string[]) => Object.fromEntries(dates.map(d => [d, entry('08:00', '16:00')]))
    const spring = eight(['2027-03-27', '2027-03-28', '2027-03-29'])
    expect(
      view({ hoursPerWeek: 56, startDate: '2027-03-27' }, spring, [2027, 2], new Date(2027, 2, 30, 0, 30), ALL_DAYS),
    ).toEqual({ kind: 'counting', balance: 0, monthChange: 0, asOf: new Date(2027, 2, 29) })
    const autumn = eight(['2027-10-29', '2027-10-30', '2027-10-31', '2027-11-01'])
    expect(
      view({ hoursPerWeek: 56, startDate: '2027-10-29' }, autumn, [2027, 10], new Date(2027, 10, 2, 0, 30), ALL_DAYS),
    ).toEqual({ kind: 'counting', balance: 0, monthChange: 0, asOf: new Date(2027, 10, 1) })
    // An hour too many on each day shows a day that is counted twice, as stepping by 24 hours does on 30 October
    const nine = Object.fromEntries(Object.keys(autumn).map(d => [d, entry('08:00', '17:00')]))
    expect(
      view({ hoursPerWeek: 56, startDate: '2027-10-29' }, nine, [2027, 10], new Date(2027, 10, 2, 0, 30), ALL_DAYS),
    ).toMatchObject({ balance: 240, monthChange: 60 })
  })
  it('does not drift with hours that do not divide evenly', () => {
    // Monday to Thursday, 7 December 2026 to 7 January 2027: 20 days due, nothing entered
    const fourDays = [1, 2, 3, 4]
    expect(
      view({ hoursPerWeek: 38.5 }, {}, [2027, 0], new Date(2027, 0, 8, 9), fourDays),
    ).toMatchObject({ balance: -11550 })
    // Monday to Friday, 7 December 2026 to 1 January 2027: 20 days of 7:20
    const days: Record<string, DayEntry> = {}
    for (let d = new Date(2026, 11, 7); d < new Date(2027, 0, 2); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      if (WEEK.includes(d.getDay())) days[`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`] = entry('08:00', '15:20')
    }
    expect(Object.keys(days)).toHaveLength(20)
    expect(view({ hoursPerWeek: 36.67 }, days, [2027, 0], new Date(2027, 0, 2, 9))).toMatchObject({ balance: -1 })
  })
})
