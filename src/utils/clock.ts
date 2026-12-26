import type { DayEntry } from '../types'

export type ClockState =
  | { kind: 'running'; block: number; start: string }
  | { kind: 'idle'; block: number }
  | { kind: 'full' }

/** "HH:MM" of the local time, seconds dropped. */
export function timeOf(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(now.getHours())}:${p(now.getMinutes())}`
}

function normalise(entry: DayEntry | undefined, shifts: number): DayEntry {
  const base: DayEntry = entry ?? { timeBlocks: [], breakMinutes: 0, activityHours: {} }
  return {
    ...base,
    timeBlocks: Array.from({ length: Math.max(shifts, base.timeBlocks.length) }, (_, i) => {
      const b = base.timeBlocks[i]
      return b ? { ...b } : { start: '', end: '' }
    }),
  }
}

/** Today's state from its entry (undefined when the day has none) and the number of shifts. */
export function clockState(entry: DayEntry | undefined, shifts: number): ClockState {
  const blocks = normalise(entry, shifts).timeBlocks.slice(0, shifts)
  const running = blocks.findIndex(b => b.start !== '' && b.end === '')
  if (running >= 0) return { kind: 'running', block: running, start: blocks[running].start }
  const idle = blocks.findIndex(b => b.start === '' && b.end === '')
  if (idle >= 0) return { kind: 'idle', block: idle }
  return { kind: 'full' }
}

/** A copy of the entry with `time` as the start of the next empty shift; the entry unchanged when not idle. */
export function clockIn(entry: DayEntry | undefined, shifts: number, time: string): DayEntry {
  const copy = normalise(entry, shifts)
  const state = clockState(entry, shifts)
  if (state.kind === 'idle') copy.timeBlocks[state.block].start = time
  return copy
}

/** A copy of the entry with `time` as the end of the running shift; the entry unchanged when not running. */
export function clockOut(entry: DayEntry | undefined, shifts: number, time: string): DayEntry {
  const copy = normalise(entry, shifts)
  const state = clockState(entry, shifts)
  if (state.kind === 'running') copy.timeBlocks[state.block].end = time
  return copy
}
