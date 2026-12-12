import type { DayEntry, DayType } from '../types'

export const DAY_TYPE_LABEL: Record<DayType, string> = {
  holiday: 'Holiday',
  dayoff: 'Day off',
  halfday: 'Half day off',
}

/** The day's type if it is a known one, else undefined (a working day). */
export function dayTypeOf(entry: DayEntry | undefined): DayType | undefined {
  // Stored data is read raw: the entry or the field can be null.
  const t = (entry as { dayType?: unknown } | null | undefined)?.dayType
  return t === 'holiday' || t === 'dayoff' || t === 'halfday' ? t : undefined
}

export const EXTRA_WORKDAY_LABEL = 'Extra working day'

/** True when the day is stored as an extra working day (the raw field is 'workday'). Only meaningful on a non-working day. */
export function isExtraWorkday(entry: DayEntry | undefined): boolean {
  // Stored data is read raw: the entry or the field can be null.
  const t = (entry as { dayType?: unknown } | null | undefined)?.dayType
  return t === 'workday'
}

/** How much of a working day each type leaves: 0 for a full day off, 0.5 for a half day off. */
export const WORKING_SHARE: Record<DayType, number> = { holiday: 0, dayoff: 0, halfday: 0.5 }

/** True for a type that takes the whole day off (a holiday or a day off). False for a half day off or no type. */
export function isFullDayOff(type: DayType | undefined): boolean {
  return type !== undefined && WORKING_SHARE[type] === 0
}

/** A copy of the entry with the type set, or with the `dayType` key removed when type is undefined. */
export function withDayType(entry: DayEntry, type: DayType | 'workday' | undefined): DayEntry {
  const copy: DayEntry = { ...entry }
  if (type === undefined) delete copy.dayType
  else copy.dayType = type
  return copy
}
