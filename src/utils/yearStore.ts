import type { MonthData, DayEntry } from '../types'

/**
 * The only module that reads or writes timesheet data.
 *
 * `freelog_data` holds the base year (the year in settings, the year the user started in) in the
 * shape v1.1.0 wrote. `freelog_data_years` holds every other year, keyed by four-digit year.
 * Reads never write. A write changes one day in one key and reads that key from storage
 * right before writing, so a write from another tab since the last read is kept.
 */

export type YearStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export type YearsData = Record<string, MonthData>

const DATA_KEY = 'freelog_data'
const YEARS_KEY = 'freelog_data_years'

export const MIN_YEAR = 2000
export const MAX_YEAR = 2100

const YEAR_KEY = /^\d{4}$/

type Obj = Record<string, unknown>

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function isValidYear(year: number): boolean {
  return Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR
}

/** A key of `freelog_data_years` that names a storable year. */
export function isValidYearKey(key: string): boolean {
  return YEAR_KEY.test(key) && isValidYear(Number(key))
}

function readObj(storage: YearStorage, key: string): Obj {
  try {
    const raw = storage.getItem(key)
    if (!raw) return {}
    const v: unknown = JSON.parse(raw)
    return isObj(v) ? v : {}
  } catch {
    return {}
  }
}

function hasAnyDay(data: MonthData): boolean {
  return Object.values(data).some(days => isObj(days) && Object.keys(days).length > 0)
}

/** The months of one year. `{}` when the year has no data or the stored value is unreadable. */
export function readYear(storage: YearStorage, baseYear: number, year: number): MonthData {
  if (year === baseYear) return readObj(storage, DATA_KEY) as MonthData
  if (!isValidYear(year)) return {}
  const value = readObj(storage, YEARS_KEY)[String(year)]
  return isObj(value) ? (value as MonthData) : {}
}

/** Sets one day of one year. Writes only the key that holds that year. */
export function writeDay(
  storage: YearStorage,
  baseYear: number,
  year: number,
  month: number,
  day: number,
  entry: DayEntry,
): void {
  if (!isValidYear(year)) throw new Error(`Cannot store timesheet data for year ${year}`)
  if (year === baseYear) {
    const data = readObj(storage, DATA_KEY)
    const days = isObj(data[month]) ? data[month] : {}
    data[month] = { ...days, [day]: entry }
    storage.setItem(DATA_KEY, JSON.stringify(data))
    return
  }
  const years = readObj(storage, YEARS_KEY)
  const key = String(year)
  const months = isObj(years[key]) ? years[key] : {}
  const days = isObj(months[month]) ? months[month] : {}
  years[key] = { ...months, [month]: { ...days, [day]: entry } }
  storage.setItem(YEARS_KEY, JSON.stringify(years))
}

/** Years other than the base year that hold at least one day, keyed by valid year only. */
function otherYears(storage: YearStorage, baseYear: number | undefined): YearsData {
  const out: YearsData = {}
  for (const [key, value] of Object.entries(readObj(storage, YEARS_KEY))) {
    if (!isValidYearKey(key) || Number(key) === baseYear || !isObj(value)) continue
    if (!hasAnyDay(value as MonthData)) continue
    out[key] = value as MonthData
  }
  return out
}

/** Sorted years to offer in the view. The base year is always included. */
export function yearsWithData(storage: YearStorage, baseYear: number): number[] {
  const years = Object.keys(otherYears(storage, baseYear)).map(Number)
  years.push(baseYear)
  return years.sort((a, b) => a - b)
}

/** Everything a backup needs. Year keys that are not valid or equal the base year are left out. */
export function readAll(
  storage: YearStorage,
  baseYear: number | undefined,
): { data: MonthData; years: YearsData } {
  return { data: readObj(storage, DATA_KEY) as MonthData, years: otherYears(storage, baseYear) }
}

/** For a confirmed restore: replaces both keys. An empty `years` removes the second key. */
export function replaceAll(storage: YearStorage, data: MonthData, years: YearsData): void {
  storage.setItem(DATA_KEY, JSON.stringify(data))
  if (Object.keys(years).length > 0) storage.setItem(YEARS_KEY, JSON.stringify(years))
  else storage.removeItem(YEARS_KEY)
}

/** True for a storage key that holds timesheet data (for `storage` events from other tabs). */
export function isDataKey(key: string | null): boolean {
  return key === null || key === DATA_KEY || key === YEARS_KEY
}

export function clearAll(storage: YearStorage): void {
  storage.removeItem(DATA_KEY)
  storage.removeItem(YEARS_KEY)
}

/** Years that hold data on this device but not in a backup, so a restore would remove them. */
export function yearsLostByRestore(
  storage: YearStorage,
  baseYear: number,
  backupBaseYear: number,
  backupYears: YearsData,
): number[] {
  const inBackup = new Set([backupBaseYear, ...Object.keys(backupYears).map(Number)])
  return yearsWithData(storage, baseYear).filter(
    y => !inBackup.has(y) && hasAnyDay(readYear(storage, baseYear, y)),
  )
}

/** True when the activity has hours above 0 on any day of any year. */
export function activityHasHours(storage: YearStorage, baseYear: number, activityId: string): boolean {
  for (const year of yearsWithData(storage, baseYear)) {
    for (const days of Object.values(readYear(storage, baseYear, year))) {
      if (!isObj(days)) continue
      for (const entry of Object.values(days)) {
        const h = isObj(entry) && isObj(entry.activityHours) ? entry.activityHours[activityId] : 0
        if (typeof h === 'number' && h > 0) return true
      }
    }
  }
  return false
}

/**
 * The years the switch offers: from the smallest of the years with data and today's year,
 * to the largest of the years with data and next year, clamped to 2000 to 2100.
 */
export function yearRange(years: number[], now: Date): { min: number; max: number } {
  const today = now.getFullYear()
  const clamp = (y: number) => Math.min(MAX_YEAR, Math.max(MIN_YEAR, y))
  return {
    min: clamp(Math.min(today, ...years)),
    max: clamp(Math.max(today + 1, ...years)),
  }
}

export function clampYear(year: number, range: { min: number; max: number }): number {
  return Math.min(range.max, Math.max(range.min, year))
}
