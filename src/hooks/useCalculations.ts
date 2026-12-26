import type { DayEntry, DayMap, TimeBlock } from '../types'
import { dayTypeOf, WORKING_SHARE } from '../utils/dayType'
import { isWorkDate, isWorkingDay } from '../utils/workingDays'

/** Parse "HH:MM" to fractional hours. Returns 0 for empty/invalid. */
export function parseTime(t: string): number {
  if (!t) return 0
  const [h, m] = t.split(':').map(Number)
  if (isNaN(h) || isNaN(m)) return 0
  return h + m / 60
}

const TIME = /^\d{1,2}:\d{2}$/

/**
 * Hours of one shift. 0 until both times are there, and when they are the same.
 * An end before the start is on the next day; the hours stay on the day the shift starts.
 */
export function blockHours(block: TimeBlock): number {
  if (!TIME.test(block.start) || !TIME.test(block.end)) return 0
  const hours = parseTime(block.end) - parseTime(block.start)
  return hours < 0 ? hours + 24 : hours
}

/** Above this many hours a shift into the next day is marked: the start and the end may be swapped. */
export const LONG_NIGHT_HOURS = 12

/** True when a shift of the day runs into the next day and is longer than LONG_NIGHT_HOURS. */
export function hasLongNight(entry: DayEntry): boolean {
  // In whole minutes: exactly 12 hours can come out as 12.000000000000002
  return entry.timeBlocks.some(b => parseTime(b.end) < parseTime(b.start) && Math.round(blockHours(b) * 60) > LONG_NIGHT_HOURS * 60)
}

/** Calculate total time hours for a day: sum of shift blocks minus break. */
export function calcTimeHours(entry: DayEntry): number {
  let total = 0
  for (const block of entry.timeBlocks) {
    total += blockHours(block)
  }
  total -= entry.breakMinutes / 60
  return Math.max(0, Math.round(total * 100) / 100)
}

/** Sum all activity hours for a day. */
export function calcActivityTotal(entry: DayEntry): number {
  let total = 0
  for (const val of Object.values(entry.activityHours)) {
    total += val || 0
  }
  return Math.round(total * 100) / 100
}

/** Discrepancy: abs(timeH - actH) > 0.1 and both non-zero. */
export function isDiscrepancy(entry: DayEntry): boolean {
  const timeH = calcTimeHours(entry)
  const actH = calcActivityTotal(entry)
  if (timeH === 0 || actH === 0) return false
  return Math.abs(timeH - actH) > 0.1
}

/** Count the days of a given month/year whose weekday is one of the working days. */
export function countWorkingDays(year: number, month: number, workingDays: readonly number[]): number {
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  let count = 0
  for (let d = 1; d <= daysInMonth; d++) {
    if (isWorkingDay(workingDays, year, month, d)) count++
  }
  return count
}

/**
 * Count remaining working days from today (inclusive) in a given month/year.
 * With monthData, a working day marked as a holiday or a day off is left out and a half day off counts as half.
 * An extra working day on a non-working day counts as one.
 */
export function countWorkingDaysRemaining(
  year: number,
  month: number,
  workingDays: readonly number[],
  monthData?: DayMap,
): number {
  const today = new Date()
  const todayYear = today.getFullYear()
  const todayMonth = today.getMonth()
  const todayDate = today.getDate()

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  let count = 0

  // If the month/year is in the past, 0 remaining
  if (year < todayYear || (year === todayYear && month < todayMonth)) return 0
  // If the month/year is in the future, count all working days
  const startDay = year === todayYear && month === todayMonth ? todayDate : 1

  for (let d = startDay; d <= daysInMonth; d++) {
    if (!isWorkDate(workingDays, year, month, d, monthData?.[d])) continue
    const type = dayTypeOf(monthData?.[d])
    count += type ? WORKING_SHARE[type] : 1
  }
  return count
}

export function useCalculations() {
  return {
    calcTimeHours,
    calcActivityTotal,
    isDiscrepancy,
    countWorkingDays,
    countWorkingDaysRemaining,
  }
}
