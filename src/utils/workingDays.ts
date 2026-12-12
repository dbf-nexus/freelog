import type { DayEntry, Settings } from '../types'
import { isExtraWorkday } from './dayType'

export const DEFAULT_WORKING_DAYS: readonly number[] = [1, 2, 3, 4, 5]

/** The working weekdays of these settings: the stored list if valid, else Monday to Friday. */
export function workingDaysOf(settings: Pick<Settings, 'workingDays'> | null | undefined): number[] {
  return parseWorkingDays(settings?.workingDays) ?? [...DEFAULT_WORKING_DAYS]
}

/** Whether the date falls on one of the working weekdays. */
export function isWorkingDay(workingDays: readonly number[], year: number, month: number, day: number): boolean {
  return workingDays.includes(new Date(year, month, day).getDay())
}

/** Whether the date is worked: a working weekday, or a day stored as an extra working day. Marks (holiday, day off, half day) are read elsewhere. */
export function isWorkDate(
  workingDays: readonly number[],
  year: number,
  month: number,
  day: number,
  entry: DayEntry | undefined,
): boolean {
  return isWorkingDay(workingDays, year, month, day) || isExtraWorkday(entry)
}

/** A valid list (1 to 7 unique integers 0 to 6), sorted ascending, or undefined. */
export function parseWorkingDays(v: unknown): number[] | undefined {
  if (!Array.isArray(v) || v.length < 1 || v.length > 7) return undefined
  for (const d of v) {
    if (typeof d !== 'number' || !Number.isInteger(d) || d < 0 || d > 6) return undefined
  }
  if (new Set(v).size !== v.length) return undefined
  // A new array: the input (React state) is never sorted in place
  return [...(v as number[])].sort((a, b) => a - b)
}
