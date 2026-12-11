import type { DayEntry } from '../types'

export const NOTE_MAX = 300

/** The day's note, trimmed and cut to NOTE_MAX, or undefined when there is none. */
export function noteOf(entry: DayEntry | undefined): string | undefined {
  // Stored data is read raw: the entry or the field can be null.
  const n = (entry as { note?: unknown } | null | undefined)?.note
  if (typeof n !== 'string') return undefined
  const trimmed = n.trim()
  return trimmed === '' ? undefined : trimmed.slice(0, NOTE_MAX)
}

/** A copy of the entry with the note set (trimmed, cut to NOTE_MAX), or with the `note` key removed when the text is blank. */
export function withNote(entry: DayEntry, text: string): DayEntry {
  const copy: DayEntry = { ...entry }
  const note = noteOf({ note: text } as DayEntry)
  if (note === undefined) delete copy.note
  else copy.note = note
  return copy
}
