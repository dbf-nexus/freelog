import { describe, it, expect } from 'vitest'
import { parseBackup } from './backup'

const settings = () => ({
  name: 'Ali Test',
  company: 'Acme',
  year: 2026,
  monthlyTarget: 160,
  shifts: 2,
  activities: [
    { id: 'a1', label: 'Design', colour: '#e8c547' },
    { id: 'a2', label: 'Review', colour: '#3b82f6' },
  ],
})

const day = () => ({
  timeBlocks: [
    { start: '09:00', end: '12:00' },
    { start: '13:00', end: '17:30' },
  ],
  breakMinutes: 30,
  activityHours: { a1: 4, a2: 3.5 },
})

// Exactly the shape triggerBackupDownload writes
const backup = () => ({
  freelog_settings: settings(),
  freelog_data: { 0: { 5: day(), 6: day() }, 11: { 31: day() } },
  freelog_favourites: { 0: ['a1', 'a2'], 11: ['a1'] },
})

// Round trip through JSON, as the app does
const roundTrip = (v: unknown) => JSON.parse(JSON.stringify(v))

function failsWith(raw: unknown, error?: string) {
  const r = parseBackup(roundTrip(raw))
  expect(r.ok).toBe(false)
  if (!r.ok && error) expect(r.error).toBe(error)
}

const SETTINGS_DAMAGED = "This backup's settings are damaged."
const DATA_DAMAGED = "This backup's timesheet data is damaged."

describe('parseBackup, valid files', () => {
  it('accepts a backup as the app writes it', () => {
    const r = parseBackup(roundTrip(backup()))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.freelog_settings).toEqual(settings())
      expect(r.value.freelog_data).toEqual(roundTrip(backup().freelog_data))
      expect(r.value.freelog_favourites).toEqual(roundTrip(backup().freelog_favourites))
    }
  })
  it('accepts a backup with only settings', () => {
    const r = parseBackup({ freelog_settings: settings() })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.freelog_data).toEqual({})
      expect(r.value.freelog_favourites).toEqual({})
    }
  })
  it('accepts null data and favourites', () => {
    const r = parseBackup({ freelog_settings: settings(), freelog_data: null, freelog_favourites: null })
    expect(r.ok).toBe(true)
  })
  it('turns a missing company into an empty string', () => {
    const s: Record<string, unknown> = settings()
    delete s.company
    const r = parseBackup({ freelog_settings: s })
    expect(r.ok && r.value.freelog_settings.company).toBe('')
  })
  it('accepts an activity hour of 30 and breakMinutes of 2000', () => {
    const d = day()
    d.breakMinutes = 2000
    d.activityHours.a1 = 30
    expect(parseBackup(roundTrip({ ...backup(), freelog_data: { 3: { 4: d } } })).ok).toBe(true)
  })
  it('turns a null activity hour into 0', () => {
    const d: Record<string, unknown> = day()
    d.activityHours = { a1: null }
    const r = parseBackup(roundTrip({ ...backup(), freelog_data: { 3: { 4: d } } }))
    expect(r.ok && r.value.freelog_data[3][4].activityHours.a1).toBe(0)
  })
  it('accepts empty time strings', () => {
    const d = day()
    d.timeBlocks = [{ start: '', end: '' }]
    expect(parseBackup(roundTrip({ ...backup(), freelog_data: { 3: { 4: d } } })).ok).toBe(true)
  })
  it('ignores unknown extra keys and does not write them back', () => {
    const raw = {
      ...backup(),
      extra: 1,
      freelog_settings: { ...settings(), theme: 'x', activities: [{ id: 'a', label: 'A', colour: '#fff', zzz: 1 }] },
      freelog_data: { 0: { 5: { ...day(), memo: 'x' } } },
    }
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value).not.toHaveProperty('extra')
      expect(r.value.freelog_settings).not.toHaveProperty('theme')
      expect(r.value.freelog_settings.activities[0]).not.toHaveProperty('zzz')
      expect(r.value.freelog_data[0][5]).not.toHaveProperty('memo')
    }
  })
})

describe('parseBackup, settings', () => {
  it('rejects missing settings', () => failsWith({ freelog_data: {} }, 'This backup has no settings.'))
  const bad: [string, (s: Record<string, unknown>) => void][] = [
    ['name missing', s => delete s.name],
    ['name empty', s => (s.name = '   ')],
    ['name not a string', s => (s.name = 5)],
    ['company not a string', s => (s.company = 5)],
    ['year missing', s => delete s.year],
    ['year as string', s => (s.year = '2026')],
    ['year 1999', s => (s.year = 1999)],
    ['year 2101', s => (s.year = 2101)],
    ['year not an integer', s => (s.year = 2026.5)],
    ['monthlyTarget missing', s => delete s.monthlyTarget],
    ['monthlyTarget 9', s => (s.monthlyTarget = 9)],
    ['monthlyTarget 401', s => (s.monthlyTarget = 401)],
    ['shifts missing', s => delete s.shifts],
    ['shifts 4', s => (s.shifts = 4)],
    ['shifts 0', s => (s.shifts = 0)],
    ['activities missing', s => delete s.activities],
    ['activities not an array', s => (s.activities = {})],
    ['13 activities', s => (s.activities = Array.from({ length: 13 }, (_, i) => ({ id: `i${i}`, label: 'L', colour: '#fff' })))],
    ['activity without id', s => (s.activities = [{ label: 'L' }])],
    ['activity label not a string', s => (s.activities = [{ id: 'a', label: 3 }])],
    ['activity colour not a string', s => (s.activities = [{ id: 'a', label: 'L', colour: 3 }])],
  ]
  for (const [title, mutate] of bad) {
    it(`rejects: ${title}`, () => {
      const s: Record<string, unknown> = settings()
      mutate(s)
      failsWith({ freelog_settings: s }, SETTINGS_DAMAGED)
    })
  }
  it('accepts 12 activities and an activity without colour', () => {
    const s = settings()
    s.activities = Array.from({ length: 12 }, (_, i) => ({ id: `i${i}`, label: 'L' })) as never
    expect(parseBackup({ freelog_settings: s }).ok).toBe(true)
  })
})

describe('parseBackup, data', () => {
  const withDay = (d: unknown) => ({ freelog_settings: settings(), freelog_data: { 3: { 4: d } } })
  it('rejects month key 12', () => failsWith({ freelog_settings: settings(), freelog_data: { 12: { 1: day() } } }, DATA_DAMAGED))
  it('rejects day key 0', () => failsWith({ freelog_settings: settings(), freelog_data: { 0: { 0: day() } } }, DATA_DAMAGED))
  it('rejects day key 32', () => failsWith({ freelog_settings: settings(), freelog_data: { 0: { 32: day() } } }, DATA_DAMAGED))
  it('rejects a time of 25:00', () => {
    const d = day()
    d.timeBlocks[0].start = '25:00'
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects a time of <b>', () => {
    const d = day()
    d.timeBlocks[0].end = '<b>'
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects an image tag with an onerror handler as a time', () => {
    const d = day()
    d.timeBlocks[0].start = '<img src=x onerror=alert(1)>'
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects more than 3 time blocks', () => {
    const d = day()
    d.timeBlocks = Array.from({ length: 4 }, () => ({ start: '', end: '' }))
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects breakMinutes as a string', () => {
    const d: Record<string, unknown> = day()
    d.breakMinutes = '30'
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects negative breakMinutes', () => {
    const d = day()
    d.breakMinutes = -1
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects an activity hour of -1', () => {
    const d = day()
    d.activityHours.a1 = -1
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects an activity hour as a string', () => {
    const d: Record<string, unknown> = day()
    d.activityHours = { a1: '3' }
    failsWith(withDay(d), DATA_DAMAGED)
  })
  it('rejects data that is not an object', () => failsWith({ freelog_settings: settings(), freelog_data: [] }, DATA_DAMAGED))
})

describe('parseBackup, favourites', () => {
  it('rejects a number in a favourites array', () =>
    failsWith({ freelog_settings: settings(), freelog_favourites: { 0: ['a', 1] } }, DATA_DAMAGED))
  it('rejects favourites month key 12', () =>
    failsWith({ freelog_settings: settings(), freelog_favourites: { 12: [] } }, DATA_DAMAGED))
  it('rejects favourites that are not an object', () =>
    failsWith({ freelog_settings: settings(), freelog_favourites: 'x' }, DATA_DAMAGED))
})

describe('parseBackup, not a backup', () => {
  const msg = 'This file is not a Freelog backup.'
  it('rejects null', () => failsWith(null, msg))
  it('rejects an array', () => failsWith([], msg))
  it('rejects a string', () => failsWith('hello', msg))
  it('rejects a number', () => failsWith(5, msg))
})

describe('parseBackup, freelog_data_years (v1.2.0)', () => {
  const withYears = (years: unknown) => ({ ...backup(), freelog_data_years: years })

  it('reads a backup as F01 triggerBackupDownload wrote it (no freelog_data_years) with {}', () => {
    const raw = backup()
    expect(raw).not.toHaveProperty('freelog_data_years')
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.freelog_data_years).toEqual({})
      expect(r.value.freelog_data).toEqual(roundTrip(backup().freelog_data))
    }
  })
  it('reads null as {}', () => {
    const r = parseBackup(roundTrip(withYears(null)))
    expect(r.ok && r.value.freelog_data_years).toEqual({})
  })
  it('accepts base year 2026 with "2027" in freelog_data_years', () => {
    const years = { 2027: { 0: { 4: day() } } }
    const r = parseBackup(roundTrip(withYears(years)))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.freelog_data_years).toEqual(roundTrip(years))
      expect(r.value.freelog_data).toEqual(roundTrip(backup().freelog_data))
    }
  })
  it('accepts the ends of the range, 2000 and 2100', () => {
    expect(parseBackup(roundTrip(withYears({ 2000: {}, 2100: { 11: { 31: day() } } }))).ok).toBe(true)
  })
  it('rejects "2026" inside freelog_data_years with base year 2026', () =>
    failsWith(withYears({ 2026: { 0: { 4: day() } } }), DATA_DAMAGED))
  it('rejects year key "27"', () => failsWith(withYears({ 27: { 0: { 4: day() } } }), DATA_DAMAGED))
  it('rejects year key "2101"', () => failsWith(withYears({ 2101: { 0: { 4: day() } } }), DATA_DAMAGED))
  it('rejects year key "1999"', () => failsWith(withYears({ 1999: {} }), DATA_DAMAGED))
  it('rejects year key "abc"', () => failsWith(withYears({ abc: {} }), DATA_DAMAGED))
  it('rejects a damaged day inside a year', () => {
    const d = day()
    d.timeBlocks[0].start = '25:00'
    failsWith(withYears({ 2027: { 0: { 4: d } } }), DATA_DAMAGED)
  })
  it('rejects month key 12 inside a year', () => failsWith(withYears({ 2027: { 12: { 1: day() } } }), DATA_DAMAGED))
  it('rejects a year whose value is not an object', () => {
    failsWith(withYears({ 2027: null }), DATA_DAMAGED)
    failsWith(withYears({ 2027: [] }), DATA_DAMAGED)
  })
  it('rejects freelog_data_years that is not an object', () => failsWith(withYears([]), DATA_DAMAGED))
})

describe('parseBackup, dayType (v1.4.0)', () => {
  const withDayType = (dayType: unknown) => ({
    ...backup(),
    freelog_data: { 11: { 23: day(), 25: { ...day(), dayType } } },
  })
  const restoredDay = (raw: unknown, m = 11, d = 25) => {
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    return r.ok ? (r.value.freelog_data[m][d] as unknown as Record<string, unknown>) : undefined
  }

  it('restores dayType holiday', () => {
    expect(restoredDay(withDayType('holiday'))).toEqual({ ...day(), dayType: 'holiday' })
  })
  it('restores dayType halfday', () => {
    expect(restoredDay(withDayType('halfday'))).toEqual({ ...day(), dayType: 'halfday' })
  })
  it('restores dayType workday', () => {
    expect(restoredDay(withDayType('workday'))).toEqual({ ...day(), dayType: 'workday' })
  })
  it('restores dayType dayoff', () => {
    expect(restoredDay(withDayType('dayoff'))).toEqual({ ...day(), dayType: 'dayoff' })
  })
  it('restores a day with an unknown type without the key', () => {
    const d = restoredDay(withDayType('sick'))
    expect(d).toEqual(day())
    expect(d && 'dayType' in d).toBe(false)
  })
  it('restores a day with a numeric type without the key', () => {
    const d = restoredDay(withDayType(7))
    expect(d).toEqual(day())
    expect(d && 'dayType' in d).toBe(false)
  })
  it('restores a day with a null type without the key', () => {
    const d = restoredDay(withDayType(null))
    expect(d && 'dayType' in d).toBe(false)
  })
  it('leaves an unmarked day without the key', () => {
    const d = restoredDay(withDayType('holiday'), 11, 23)
    expect(d && 'dayType' in d).toBe(false)
  })
  it('restores dayType inside freelog_data_years', () => {
    const raw = { ...backup(), freelog_data_years: { 2027: { 0: { 1: { ...day(), dayType: 'holiday' } } } } }
    const r = parseBackup(roundTrip(raw))
    expect(r.ok && r.value.freelog_data_years['2027'][0][1].dayType).toBe('holiday')
  })
  it('a backup made before this change restores to exactly the same object as before', () => {
    // The object parseBackup returned for this file before v1.4.0, written out by hand
    const before = {
      freelog_settings: settings(),
      freelog_data: {
        0: { 5: day(), 6: day() },
        11: { 31: day() },
      },
      freelog_favourites: { 0: ['a1', 'a2'], 11: ['a1'] },
      freelog_data_years: { 2027: { 2: { 3: day() } } },
    }
    const raw = { ...backup(), freelog_data_years: { 2027: { 2: { 3: day() } } } }
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value).toStrictEqual(roundTrip(before))
      expect(JSON.stringify(r.value)).not.toContain('dayType')
    }
  })
})

describe('parseBackup, workingDays (v1.5.0)', () => {
  const withWorkingDays = (workingDays: unknown) => ({
    ...backup(),
    freelog_settings: { ...settings(), workingDays },
  })
  const restoredSettings = (raw: unknown) => {
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    return r.ok ? (r.value.freelog_settings as unknown as Record<string, unknown>) : {}
  }

  it('restores workingDays [0,1,2,3,4]', () => {
    expect(restoredSettings(withWorkingDays([0, 1, 2, 3, 4]))).toEqual({ ...settings(), workingDays: [0, 1, 2, 3, 4] })
  })
  it('restores [4,0,1] as [0,1,4]', () => {
    expect(restoredSettings(withWorkingDays([4, 0, 1])).workingDays).toEqual([0, 1, 4])
  })
  it('restores the settings without the key for []', () => {
    const s = restoredSettings(withWorkingDays([]))
    expect(s).toEqual(settings())
    expect('workingDays' in s).toBe(false)
  })
  it('restores the settings without the key for [9]', () => {
    const s = restoredSettings(withWorkingDays([9]))
    expect(s).toEqual(settings())
    expect('workingDays' in s).toBe(false)
  })
  it("restores the settings without the key for 'x'", () => {
    const s = restoredSettings(withWorkingDays('x'))
    expect(s).toEqual(settings())
    expect('workingDays' in s).toBe(false)
  })
  it('a backup made before this change restores to exactly the same object as before', () => {
    // The object parseBackup returned for this file on v1.4.0, written out by hand
    const before = {
      freelog_settings: settings(),
      freelog_data: {
        0: { 5: day(), 6: day() },
        11: { 31: day() },
      },
      freelog_favourites: { 0: ['a1', 'a2'], 11: ['a1'] },
      freelog_data_years: {},
    }
    const r = parseBackup(roundTrip(backup()))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value).toStrictEqual(roundTrip(before))
      expect('workingDays' in r.value.freelog_settings).toBe(false)
    }
  })
})

describe('parseBackup, hourlyRate (v1.6.0)', () => {
  const withRate = (hourlyRate: unknown) => ({
    ...backup(),
    freelog_settings: { ...settings(), hourlyRate },
  })
  const restoredSettings = (raw: unknown) => {
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    return r.ok ? (r.value.freelog_settings as unknown as Record<string, unknown>) : {}
  }

  it('restores hourlyRate 12.5', () => {
    expect(restoredSettings(withRate(12.5))).toEqual({ ...settings(), hourlyRate: 12.5 })
  })
  it.each([0, -3, '12', 20000])('restores the settings without the key for %j', bad => {
    const s = restoredSettings(withRate(bad))
    expect(s).toEqual(settings())
    expect('hourlyRate' in s).toBe(false)
  })
  it('a backup made before this change restores to exactly the same object as before', () => {
    const before = {
      freelog_settings: settings(),
      freelog_data: {
        0: { 5: day(), 6: day() },
        11: { 31: day() },
      },
      freelog_favourites: { 0: ['a1', 'a2'], 11: ['a1'] },
      freelog_data_years: {},
    }
    const r = parseBackup(roundTrip(backup()))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value).toStrictEqual(roundTrip(before))
      expect('hourlyRate' in r.value.freelog_settings).toBe(false)
    }
  })
})

describe('parseBackup, note (v1.7.0)', () => {
  const withNote = (note: unknown, extra: Record<string, unknown> = {}) => ({
    ...backup(),
    freelog_data: { 11: { 23: day(), 25: { ...day(), ...extra, note } } },
  })
  const restoredDay = (raw: unknown, m = 11, d = 25) => {
    const r = parseBackup(roundTrip(raw))
    expect(r.ok).toBe(true)
    return r.ok ? (r.value.freelog_data[m][d] as unknown as Record<string, unknown>) : undefined
  }

  it('restores a note', () => {
    expect(restoredDay(withNote('Client call'))).toEqual({ ...day(), note: 'Client call' })
  })
  it('trims a note', () => {
    expect(restoredDay(withNote('  Eid  '))?.note).toBe('Eid')
  })
  it('restores dayType and note together', () => {
    expect(restoredDay(withNote('Eid', { dayType: 'holiday' }))).toEqual({ ...day(), dayType: 'holiday', note: 'Eid' })
  })
  it.each([7, null, '', '   '])('drops note %j and keeps the day', bad => {
    const d = restoredDay(withNote(bad))
    expect(d).toBeDefined()
    expect('note' in (d as object)).toBe(false)
    expect(d).toEqual(day())
  })
  it('cuts a long note to 300 characters', () => {
    expect((restoredDay(withNote('c'.repeat(400)))?.note as string).length).toBe(300)
  })
  it('restores a day without a note exactly', () => {
    const raw = { ...backup(), freelog_data: { 11: { 25: day() } } }
    expect(restoredDay(raw)).toStrictEqual(day())
  })
})

describe('parseBackup, flextime (v1.11.0)', () => {
  const flextime = { enabled: true, hoursPerWeek: 38.5, startDate: '2026-12-01', openingMinutes: -90 }
  const restore = (extra: object) => {
    const r = parseBackup(roundTrip({ ...backup(), freelog_settings: { ...settings(), ...extra } }))
    if (!r.ok) throw new Error(r.error)
    return r.value.freelog_settings
  }

  it('restores a valid object, switched on or off', () => {
    expect(restore({ flextime })).toStrictEqual({ ...settings(), flextime })
    const off = { ...flextime, enabled: false }
    expect(restore({ flextime: off })).toStrictEqual({ ...settings(), flextime: off })
  })
  it('drops an invalid object and keeps the settings', () => {
    for (const bad of [null, 40, 'on', {}, { ...flextime, startDate: '2026-02-30' }, { ...flextime, hoursPerWeek: 0 }]) {
      expect(restore({ flextime: bad })).toStrictEqual(settings())
    }
  })
  it('drops keys it does not know', () => {
    expect(restore({ flextime: { ...flextime, limit: 5 } })).toStrictEqual({ ...settings(), flextime })
  })
  it('leaves a backup from before exactly as it was', () => {
    expect(restore({})).toStrictEqual(settings())
  })
})
