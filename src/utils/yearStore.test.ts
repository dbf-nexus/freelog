import { describe, it, expect } from 'vitest'
import type { DayEntry } from '../types'
import {
  readYear,
  writeDay,
  yearsWithData,
  readAll,
  replaceAll,
  clearAll,
  yearsLostByRestore,
  activityHasHours,
  yearRange,
  clampYear,
  isDataKey,
  type YearStorage,
} from './yearStore'

class MemoryStorage implements YearStorage {
  map = new Map<string, string>()
  writes: string[] = []
  constructor(init: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(init)) this.map.set(k, v)
  }
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null
  }
  setItem(key: string, value: string) {
    this.writes.push(key)
    this.map.set(key, String(value))
  }
  removeItem(key: string) {
    this.writes.push(key)
    this.map.delete(key)
  }
}

const BASE = 2026

const entry = (hours: number, id = 'a1'): DayEntry => ({
  timeBlocks: [{ start: '09:00', end: '13:00' }],
  breakMinutes: 0,
  activityHours: { [id]: hours },
})

// The seed of the F02 acceptance checks, as v1.1.0 stored it
const SEED_DATA = JSON.stringify({
  0: { 15: { timeBlocks: [{ start: '09:00', end: '13:00' }], breakMinutes: 0, activityHours: { a1: 4 } } },
  11: { 3: { timeBlocks: [{ start: '10:00', end: '12:00' }], breakMinutes: 0, activityHours: { a1: 2 } } },
})

describe('yearStore, a new user with no keys', () => {
  it('reads {} for every year and offers only the base year', () => {
    const s = new MemoryStorage()
    expect(readYear(s, BASE, BASE)).toEqual({})
    expect(readYear(s, BASE, 2027)).toEqual({})
    expect(readYear(s, BASE, 2025)).toEqual({})
    expect(yearsWithData(s, BASE)).toEqual([BASE])
    expect(readAll(s, BASE)).toEqual({ data: {}, years: {} })
    expect(s.writes).toEqual([])
  })
})

describe('yearStore, an existing v1.1.0 user with only freelog_data', () => {
  it('reads the base year unchanged and the next year as {}', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    expect(readYear(s, BASE, BASE)).toEqual(JSON.parse(SEED_DATA))
    expect(readYear(s, BASE, 2027)).toEqual({})
    expect(yearsWithData(s, BASE)).toEqual([BASE])
    expect(s.getItem('freelog_data')).toBe(SEED_DATA)
    expect(s.getItem('freelog_data_years')).toBeNull()
    expect(s.writes).toEqual([])
  })
})

describe('yearStore, writeDay', () => {
  it('a write to the next year leaves freelog_data byte for byte unchanged', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    writeDay(s, BASE, 2027, 0, 4, entry(2.5))
    expect(s.getItem('freelog_data')).toBe(SEED_DATA)
    expect(s.writes).toEqual(['freelog_data_years'])
    expect(JSON.parse(s.getItem('freelog_data_years') as string)).toEqual({ 2027: { 0: { 4: entry(2.5) } } })
    expect(readYear(s, BASE, 2027)).toEqual({ 0: { 4: entry(2.5) } })
    expect(yearsWithData(s, BASE)).toEqual([2026, 2027])
  })

  it('a write to the base year leaves freelog_data_years byte for byte unchanged', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    writeDay(s, BASE, 2027, 0, 4, entry(2.5))
    const years = s.getItem('freelog_data_years')
    s.writes = []
    writeDay(s, BASE, BASE, 11, 4, entry(1))
    expect(s.getItem('freelog_data_years')).toBe(years)
    expect(s.writes).toEqual(['freelog_data'])
    const base = readYear(s, BASE, BASE)
    expect(base[11][3]).toEqual(JSON.parse(SEED_DATA)[11][3])
    expect(base[11][4]).toEqual(entry(1))
    expect(base[0][15]).toEqual(JSON.parse(SEED_DATA)[0][15])
  })

  it('keeps a day another writer added to the same key after the last read', () => {
    for (const year of [BASE, 2027]) {
      const s = new MemoryStorage({ freelog_data: SEED_DATA })
      writeDay(s, BASE, year, 0, 4, entry(1))
      // This tab's last read
      const seen = readYear(s, BASE, year)
      expect(seen[0][5]).toBeUndefined()
      // A second tab writes January 5 of the same year
      writeDay(s, BASE, year, 0, 5, entry(3))
      // This tab then writes January 6
      writeDay(s, BASE, year, 0, 6, entry(2))
      const now = readYear(s, BASE, year)
      expect(now[0][4]).toEqual(entry(1))
      expect(now[0][5]).toEqual(entry(3))
      expect(now[0][6]).toEqual(entry(2))
    }
  })

  it('keeps a day a v1.1.0 tab wrote straight into freelog_data', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    const old = JSON.parse(SEED_DATA)
    old[11][4] = entry(1)
    s.setItem('freelog_data', JSON.stringify(old))
    writeDay(s, BASE, BASE, 11, 5, entry(2))
    const base = readYear(s, BASE, BASE)
    expect(base[11][3]).toEqual(old[11][3])
    expect(base[11][4]).toEqual(entry(1))
    expect(base[11][5]).toEqual(entry(2))
  })

  it('throws for a year that cannot be stored and writes nothing', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    expect(() => writeDay(s, BASE, 1999, 0, 1, entry(1))).toThrow()
    expect(() => writeDay(s, BASE, 2101, 0, 1, entry(1))).toThrow()
    expect(() => writeDay(s, BASE, 2026.5, 0, 1, entry(1))).toThrow()
    expect(s.writes).toEqual([])
    expect(s.getItem('freelog_data')).toBe(SEED_DATA)
  })

  it('accepts the ends of the range', () => {
    const s = new MemoryStorage()
    writeDay(s, BASE, 2000, 0, 1, entry(1))
    writeDay(s, BASE, 2100, 0, 1, entry(1))
    expect(yearsWithData(s, BASE)).toEqual([2000, 2026, 2100])
  })
})

describe('yearStore, keys in freelog_data_years that are not a year to show', () => {
  const stored = JSON.stringify({
    1970: { 0: { 1: entry(9) } },
    abc: { 0: { 1: entry(9) } },
    2026: { 0: { 1: entry(9) } },
    2027: { 0: { 4: entry(2.5) } },
  })

  it('reads ignore them and the stored value is not rewritten', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA, freelog_data_years: stored })
    expect(readYear(s, BASE, BASE)).toEqual(JSON.parse(SEED_DATA))
    expect(readYear(s, BASE, 1970)).toEqual({})
    expect(yearsWithData(s, BASE)).toEqual([2026, 2027])
    expect(readAll(s, BASE)).toEqual({
      data: JSON.parse(SEED_DATA),
      years: { 2027: { 0: { 4: entry(2.5) } } },
    })
    expect(activityHasHours(s, BASE, 'a1')).toBe(true)
    expect(s.writes).toEqual([])
    expect(s.getItem('freelog_data_years')).toBe(stored)
  })

  it('a write to another year keeps them as they were', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA, freelog_data_years: stored })
    writeDay(s, BASE, 2028, 1, 1, entry(1))
    const after = JSON.parse(s.getItem('freelog_data_years') as string)
    const before = JSON.parse(stored)
    expect(after[1970]).toEqual(before[1970])
    expect(after.abc).toEqual(before.abc)
    expect(after[2026]).toEqual(before[2026])
    expect(after[2027]).toEqual(before[2027])
  })

  it('a year with an empty object is not a year with data', () => {
    const s = new MemoryStorage({ freelog_data_years: JSON.stringify({ 2030: {}, 2031: { 0: {} } }) })
    expect(yearsWithData(s, BASE)).toEqual([BASE])
  })
})

describe('yearStore, unreadable JSON', () => {
  it('in freelog_data reads as {} and does not write', () => {
    const s = new MemoryStorage({ freelog_data: '{not json', freelog_data_years: JSON.stringify({ 2027: { 0: { 4: entry(1) } } }) })
    expect(readYear(s, BASE, BASE)).toEqual({})
    expect(readYear(s, BASE, 2027)).toEqual({ 0: { 4: entry(1) } })
    expect(yearsWithData(s, BASE)).toEqual([2026, 2027])
    expect(s.writes).toEqual([])
    expect(s.getItem('freelog_data')).toBe('{not json')
  })

  it('in freelog_data_years reads as {} and does not write', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA, freelog_data_years: '[[[' })
    expect(readYear(s, BASE, BASE)).toEqual(JSON.parse(SEED_DATA))
    expect(readYear(s, BASE, 2027)).toEqual({})
    expect(yearsWithData(s, BASE)).toEqual([BASE])
    expect(readAll(s, BASE).years).toEqual({})
    expect(s.writes).toEqual([])
    expect(s.getItem('freelog_data_years')).toBe('[[[')
  })

  it('JSON that is not an object reads as {}', () => {
    const s = new MemoryStorage({ freelog_data: '[1,2]', freelog_data_years: '"2027"' })
    expect(readYear(s, BASE, BASE)).toEqual({})
    expect(readYear(s, BASE, 2027)).toEqual({})
  })
})

describe('yearStore, replaceAll and clearAll', () => {
  it('replaceAll writes both keys', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    replaceAll(s, { 1: { 2: entry(3) } }, { 2027: { 0: { 4: entry(1) } } })
    expect(readYear(s, BASE, BASE)).toEqual({ 1: { 2: entry(3) } })
    expect(readYear(s, BASE, 2027)).toEqual({ 0: { 4: entry(1) } })
  })

  it('replaceAll with no other years removes freelog_data_years', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA, freelog_data_years: JSON.stringify({ 2027: { 0: { 4: entry(1) } } }) })
    replaceAll(s, JSON.parse(SEED_DATA), {})
    expect(s.getItem('freelog_data')).toBe(SEED_DATA)
    expect(s.getItem('freelog_data_years')).toBeNull()
  })

  it('clearAll removes both keys and nothing else', () => {
    const s = new MemoryStorage({
      freelog_data: SEED_DATA,
      freelog_data_years: '{}',
      freelog_settings: 'x',
      freelog_favourites: 'y',
    })
    clearAll(s)
    expect(s.getItem('freelog_data')).toBeNull()
    expect(s.getItem('freelog_data_years')).toBeNull()
    expect(s.getItem('freelog_settings')).toBe('x')
    expect(s.getItem('freelog_favourites')).toBe('y')
  })
})

describe('yearStore, yearsLostByRestore', () => {
  const twoYears = () =>
    new MemoryStorage({
      freelog_data: SEED_DATA,
      freelog_data_years: JSON.stringify({ 2027: { 0: { 4: entry(2.5) } } }),
    })

  it('names a year the backup does not hold', () => {
    expect(yearsLostByRestore(twoYears(), BASE, 2026, {})).toEqual([2027])
  })

  it('is empty when the backup holds every year', () => {
    expect(yearsLostByRestore(twoYears(), BASE, 2026, { 2027: {} })).toEqual([])
  })

  it('names the device base year when the backup has another base year', () => {
    expect(yearsLostByRestore(twoYears(), BASE, 2025, { 2027: {} })).toEqual([2026])
  })

  it('does not name an empty base year', () => {
    const s = new MemoryStorage()
    expect(yearsLostByRestore(s, 2027, 2026, {})).toEqual([])
  })
})

describe('yearStore, activityHasHours', () => {
  it('finds hours in any year', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    expect(activityHasHours(s, BASE, 'a1')).toBe(true)
    expect(activityHasHours(s, BASE, 'a2')).toBe(false)
    writeDay(s, BASE, 2027, 0, 5, entry(1, 'a2'))
    expect(activityHasHours(s, BASE, 'a2')).toBe(true)
  })

  it('does not count 0 hours', () => {
    const s = new MemoryStorage()
    writeDay(s, BASE, 2027, 0, 5, entry(0, 'a2'))
    expect(activityHasHours(s, BASE, 'a2')).toBe(false)
  })
})

describe('yearStore, the year range', () => {
  it('the seed at 2027-01-01 gives 2026 to 2028', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    expect(yearRange(yearsWithData(s, BASE), new Date(2027, 0, 1, 0, 30))).toEqual({ min: 2026, max: 2028 })
  })

  it('a clock at 1970 gives a range that starts at 2000', () => {
    const r = yearRange([2026], new Date(1970, 0, 1))
    expect(r).toEqual({ min: 2000, max: 2026 })
    expect(clampYear(1970, r)).toBe(2000)
  })

  it('a year with data at 2030 extends the range to 2030', () => {
    const s = new MemoryStorage({ freelog_data: SEED_DATA })
    writeDay(s, BASE, 2030, 0, 1, entry(1))
    expect(yearRange(yearsWithData(s, BASE), new Date(2027, 0, 1))).toEqual({ min: 2026, max: 2030 })
  })

  it('a clock past 2100 stays at 2100', () => {
    const r = yearRange([2026], new Date(2150, 0, 1))
    expect(r).toEqual({ min: 2026, max: 2100 })
    expect(clampYear(2150, r)).toBe(2100)
  })
})

describe('yearStore, isDataKey', () => {
  it('matches the two data keys and a cleared storage', () => {
    expect(isDataKey('freelog_data')).toBe(true)
    expect(isDataKey('freelog_data_years')).toBe(true)
    expect(isDataKey(null)).toBe(true)
    expect(isDataKey('freelog_settings')).toBe(false)
    expect(isDataKey('freelog_data_yearsX')).toBe(false)
  })
})
