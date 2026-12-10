import type { DayEntry, DayType } from '../types'

export const DAY_TYPE_LABEL: Record<DayType, string> = { holiday: 'Holiday', dayoff: 'Day off' }

/** The day's type if it is a known one, else undefined (a working day). */
export function dayTypeOf(entry: DayEntry | undefined): DayType | undefined {
  // Stored data is read raw: the entry or the field can be null.
  const t = (entry as { dayType?: unknown } | null | undefined)?.dayType
  return t === 'holiday' || t === 'dayoff' ? t : undefined
}

/** A copy of the entry with the type set, or with the `dayType` key removed when type is undefined. */
export function withDayType(entry: DayEntry, type: DayType | undefined): DayEntry {
  const copy: DayEntry = { ...entry }
  if (type === undefined) delete copy.dayType
  else copy.dayType = type
  return copy
}
