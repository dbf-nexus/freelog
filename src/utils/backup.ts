import type { Settings, Activity, MonthData, DayEntry, MonthFavourites } from '../types'
import { readAll, isValidYearKey, type YearsData } from './yearStore'
import { parseWorkingDays } from './workingDays'
import { parseHourlyRate } from './rate'
import { parseFlextime } from './flextime'
import { noteOf } from './dayNote'
import { dayTypeOf, isExtraWorkday } from './dayType'

export type ParsedBackup =
  | {
      ok: true
      value: {
        freelog_settings: Settings
        freelog_data: MonthData
        freelog_favourites: MonthFavourites
        freelog_data_years: YearsData
      }
    }
  | { ok: false; error: string }

const MONTH_KEY = /^(?:\d|1[01])$/
const DAY_KEY = /^(?:[1-9]|[12]\d|3[01])$/
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

type Obj = Record<string, unknown>

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function parseSettings(v: unknown): Settings | null {
  if (!isObj(v)) return null
  const { name, company, year, monthlyTarget, shifts, activities } = v
  if (typeof name !== 'string' || name.trim().length < 1) return null
  if (company !== undefined && typeof company !== 'string') return null
  if (!isNum(year) || !Number.isInteger(year) || year < 2000 || year > 2100) return null
  if (!isNum(monthlyTarget) || monthlyTarget < 10 || monthlyTarget > 400) return null
  if (shifts !== 1 && shifts !== 2 && shifts !== 3) return null
  if (!Array.isArray(activities) || activities.length > 12) return null
  const acts: Activity[] = []
  for (const a of activities) {
    if (!isObj(a) || typeof a.id !== 'string' || typeof a.label !== 'string') return null
    if (a.colour !== undefined && typeof a.colour !== 'string') return null
    const act = { id: a.id, label: a.label } as Activity
    if (typeof a.colour === 'string') act.colour = a.colour
    acts.push(act)
  }
  const out: Settings = { name, company: company ?? '', year, monthlyTarget, shifts, activities: acts }
  // Lenient: an invalid workingDays is dropped and the settings are kept (Monday to Friday)
  const workingDays = parseWorkingDays(v.workingDays)
  if (workingDays) out.workingDays = workingDays
  // Lenient: an invalid hourlyRate is dropped and the settings are kept (no rate)
  const hourlyRate = parseHourlyRate(v.hourlyRate)
  if (hourlyRate !== undefined) out.hourlyRate = hourlyRate
  // Lenient: an invalid flextime is dropped and the settings are kept (no flextime account)
  const flextime = parseFlextime(v.flextime)
  if (flextime) out.flextime = flextime
  return out
}

function parseDay(v: unknown): DayEntry | null {
  if (!isObj(v)) return null
  const { timeBlocks, breakMinutes, activityHours } = v
  if (!Array.isArray(timeBlocks) || timeBlocks.length > 3) return null
  const blocks = []
  for (const b of timeBlocks) {
    if (!isObj(b) || typeof b.start !== 'string' || typeof b.end !== 'string') return null
    if ((b.start !== '' && !TIME.test(b.start)) || (b.end !== '' && !TIME.test(b.end))) return null
    blocks.push({ start: b.start, end: b.end })
  }
  if (!isNum(breakMinutes) || breakMinutes < 0) return null
  if (!isObj(activityHours)) return null
  const hours: Record<string, number> = {}
  for (const [k, h] of Object.entries(activityHours)) {
    if (h === null) hours[k] = 0
    else if (isNum(h) && h >= 0) hours[k] = h
    else return null
  }
  const out: DayEntry = { timeBlocks: blocks, breakMinutes, activityHours: hours }
  // Lenient: an unknown dayType (from a later version) is dropped and the day is kept. An extra working day is kept too.
  const type = dayTypeOf(v as unknown as DayEntry)
  if (type) out.dayType = type
  else if (isExtraWorkday(v as unknown as DayEntry)) out.dayType = 'workday'
  // Lenient: a note that is not a string or is blank is dropped, a long one is cut; the day is kept
  const note = noteOf(v as unknown as DayEntry)
  if (note !== undefined) out.note = note
  return out
}

function parseData(v: unknown): MonthData | null {
  if (v === undefined || v === null) return {}
  if (!isObj(v)) return null
  const out: Record<string, Record<string, DayEntry>> = {}
  for (const [m, days] of Object.entries(v)) {
    if (!MONTH_KEY.test(m) || !isObj(days)) return null
    const monthOut: Record<string, DayEntry> = {}
    for (const [d, day] of Object.entries(days)) {
      if (!DAY_KEY.test(d)) return null
      const entry = parseDay(day)
      if (!entry) return null
      monthOut[d] = entry
    }
    out[m] = monthOut
  }
  return out as unknown as MonthData
}

/** Every year other than the base year. Missing or null (any backup made before v1.2.0) is {}. */
function parseYears(v: unknown, baseYear: number): YearsData | null {
  if (v === undefined || v === null) return {}
  if (!isObj(v)) return null
  const out: YearsData = {}
  for (const [y, months] of Object.entries(v)) {
    if (!isValidYearKey(y) || Number(y) === baseYear || !isObj(months)) return null
    const data = parseData(months)
    if (!data) return null
    out[y] = data
  }
  return out
}

function parseFavourites(v: unknown): MonthFavourites | null {
  if (v === undefined || v === null) return {}
  if (!isObj(v)) return null
  const out: Record<string, string[]> = {}
  for (const [m, ids] of Object.entries(v)) {
    if (!MONTH_KEY.test(m) || !Array.isArray(ids) || !ids.every(i => typeof i === 'string')) return null
    out[m] = [...ids]
  }
  return out as unknown as MonthFavourites
}

/** Strictly checks a parsed backup file. Returns clean copies of the stored values. */
export function parseBackup(raw: unknown): ParsedBackup {
  if (!isObj(raw)) return { ok: false, error: 'This file is not a Freelog backup.' }
  if (raw.freelog_settings === undefined || raw.freelog_settings === null) {
    return { ok: false, error: 'This backup has no settings.' }
  }
  const settings = parseSettings(raw.freelog_settings)
  if (!settings) return { ok: false, error: "This backup's settings are damaged." }
  const data = parseData(raw.freelog_data)
  const favourites = parseFavourites(raw.freelog_favourites)
  const years = parseYears(raw.freelog_data_years, settings.year)
  if (!data || !favourites || !years) return { ok: false, error: "This backup's timesheet data is damaged." }
  return {
    ok: true,
    value: { freelog_settings: settings, freelog_data: data, freelog_favourites: favourites, freelog_data_years: years },
  }
}

export function triggerBackupDownload() {
  const settings = JSON.parse(localStorage.getItem('freelog_settings') || 'null')
  const baseYear = typeof settings?.year === 'number' ? settings.year : undefined
  const { data, years } = readAll(localStorage, baseYear)
  const backup = {
    freelog_settings: settings,
    freelog_data: data,
    freelog_favourites: JSON.parse(localStorage.getItem('freelog_favourites') || '{}'),
    freelog_data_years: years,
  }
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const today = new Date().toISOString().slice(0, 10)
  a.href = url
  a.download = `freelog_backup_${today}.json`
  a.click()
  URL.revokeObjectURL(url)
  localStorage.setItem('freelog_backup_date', new Date().toISOString())
}
