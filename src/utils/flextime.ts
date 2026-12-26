import type { DayEntry, Flextime, MonthData } from '../types'
import { parseTime } from '../hooks/useCalculations'
import { dayTypeOf, WORKING_SHARE } from './dayType'
import { isWorkingDay } from './workingDays'
import { MIN_YEAR, MAX_YEAR } from './yearStore'

const MAX_MINUTES = 600000

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** A clean flextime object, or undefined when any part is invalid. */
export function parseFlextime(v: unknown): Flextime | undefined {
  if (!isObj(v)) return undefined
  const { enabled, hoursPerWeek, startDate, openingMinutes } = v
  if (typeof enabled !== 'boolean') return undefined
  if (typeof hoursPerWeek !== 'number' || !Number.isFinite(hoursPerWeek)) return undefined
  const hours = Math.round(hoursPerWeek * 100) / 100
  if (hours < 1 || hours > 80) return undefined
  if (typeof startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return undefined
  const [y, m, d] = startDate.split('-').map(Number)
  if (y < MIN_YEAR || y > MAX_YEAR) return undefined
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return undefined
  if (typeof openingMinutes !== 'number' || !Number.isInteger(openingMinutes)) return undefined
  if (Math.abs(openingMinutes) > MAX_MINUTES) return undefined
  return { enabled, hoursPerWeek: hours, startDate, openingMinutes }
}

/**
 * The minutes of a typed balance: "12:30", "-2:00", or decimal hours with a point or a comma.
 * Empty is 0. Undefined for anything else and beyond 10000 hours either way.
 */
export function parseBalance(text: string): number | undefined {
  const t = text.trim()
  if (t === '') return 0
  const hm = /^([+\-\u2212]?)(\d+):([0-5]\d)$/.exec(t)
  const dec = hm ? null : /^([+\-\u2212]?)(\d+(?:[.,]\d+)?)$/.exec(t)
  const m = hm ?? dec
  if (!m) return undefined
  const minutes = hm ? Number(hm[2]) * 60 + Number(hm[3]) : Math.round(Number(m[2].replace(',', '.')) * 60)
  if (minutes > MAX_MINUTES) return undefined
  return m[1] === '' || m[1] === '+' || minutes === 0 ? minutes : -minutes
}

/** "+12:30", "-2:00", "0:00". Never "-0:00". */
export function formatBalance(minutes: number): string {
  const abs = Math.abs(minutes)
  const sign = minutes > 0 ? '+' : minutes < 0 ? '-' : ''
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`
}

/**
 * Whole minutes worked: the blocks minus the break, read as calcTimeHours reads them.
 * Stored data is read raw: a damaged entry gives 0 and never throws.
 */
export function workedMinutes(entry: DayEntry | undefined): number {
  const raw: unknown = entry
  if (!isObj(raw) || !Array.isArray(raw.timeBlocks)) return 0
  if (typeof raw.breakMinutes !== 'number' || !Number.isFinite(raw.breakMinutes)) return 0
  let total = 0
  for (const block of raw.timeBlocks as unknown[]) {
    if (!isObj(block) || typeof block.start !== 'string' || typeof block.end !== 'string') return 0
    const start = parseTime(block.start)
    const end = parseTime(block.end)
    if (start > 0 || end > 0) total += Math.max(0, end - start) * 60
  }
  return Math.max(0, Math.round(total - raw.breakMinutes))
}

/** The share of a day's hours that is due: 0 on a non-working weekday, also when it is an extra working day. */
export function dueShare(
  workingDays: readonly number[],
  year: number,
  month: number,
  day: number,
  entry: DayEntry | undefined,
): number {
  if (!isWorkingDay(workingDays, year, month, day)) return 0
  const type = dayTypeOf(entry)
  return type ? WORKING_SHARE[type] : 1
}

export type FlextimeView =
  /** The month in view ended before the account starts. Checked first. */
  | { kind: 'before' }
  /** No day has counted yet: the start date is today or later. */
  | { kind: 'waiting'; balance: number }
  /** `asOf` is the last day counted; `monthChange` is the part of the month in view. */
  | { kind: 'counting'; balance: number; monthChange: number; asOf: Date }

/**
 * The account for the month in view, up to its last day or yesterday, whichever is earlier.
 * Days are stepped by the calendar, never by 24 hours: a clock change makes a day longer or shorter.
 * The hours due are added as shares of a day and turned into minutes once, at the end, so nothing drifts.
 */
export function flextimeOf(
  flextime: Flextime,
  workingDays: readonly number[],
  getYear: (year: number) => MonthData,
  year: number,
  month: number,
  now: Date,
): FlextimeView {
  const [sy, sm, sd] = flextime.startDate.split('-').map(Number)
  const num = (d: Date) => d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate()
  const start = new Date(sy, sm - 1, sd)
  const monthEnd = new Date(year, month + 1, 0)
  if (num(monthEnd) < num(start)) return { kind: 'before' }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const asOf = num(monthEnd) < num(yesterday) ? monthEnd : yesterday
  if (num(asOf) < num(start)) return { kind: 'waiting', balance: flextime.openingMinutes }
  const perDay = (flextime.hoursPerWeek * 60) / workingDays.length
  let worked = 0
  let due = 0
  let monthWorked = 0
  let monthDue = 0
  let loaded = -1
  let data: MonthData = {}
  for (let d = start; num(d) <= num(asOf); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const y = d.getFullYear()
    const m = d.getMonth()
    if (y !== loaded) {
      data = getYear(y)
      loaded = y
    }
    const entry = data[m]?.[d.getDate()]
    const minutes = workedMinutes(entry)
    const share = dueShare(workingDays, y, m, d.getDate(), entry)
    worked += minutes
    due += share
    if (y === year && m === month) {
      monthWorked += minutes
      monthDue += share
    }
  }
  return {
    kind: 'counting',
    // + 0 turns -0 into 0
    balance: Math.round(flextime.openingMinutes + worked - due * perDay) + 0,
    monthChange: Math.round(monthWorked - monthDue * perDay) + 0,
    asOf,
  }
}
