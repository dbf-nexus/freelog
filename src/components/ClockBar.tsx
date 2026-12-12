import { useEffect, useState } from 'react'
import type { Settings, MonthData, DayEntry } from '../types'
import { clockState, clockIn, clockOut, timeOf } from '../utils/clock'
import { isWorkDate, workingDaysOf } from '../utils/workingDays'
import { dayTypeOf, isFullDayOff } from '../utils/dayType'

interface Props {
  settings: Settings
  year: number
  month: number
  getYear: (year: number) => MonthData
  onDayChange: (year: number, month: number, day: number, entry: DayEntry) => void
}

const IDLE_CLASSES =
  'px-4 py-2 rounded-lg bg-gold-solid text-deep-text text-sm font-semibold hover:bg-gold-highlight transition-colors'
const RUNNING_CLASSES =
  'px-4 py-2 rounded-lg border border-gold-solid text-gold-solid text-sm font-semibold hover:bg-gold-solid/10 transition-colors'

export default function ClockBar({ settings, year, month, getYear, onDayChange }: Props) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const entry = getYear(year)[month]?.[now.getDate()]
  if (
    year !== now.getFullYear() ||
    month !== now.getMonth() ||
    !isWorkDate(workingDaysOf(settings), year, month, now.getDate(), entry) ||
    isFullDayOff(dayTypeOf(entry))
  ) {
    return null
  }
  const state = clockState(entry, settings.shifts)
  const multi = settings.shifts > 1

  const handleClick = () => {
    const t = new Date()
    const y = t.getFullYear()
    const m = t.getMonth()
    const d = t.getDate()
    const fresh = getYear(y)[m]?.[d]
    if (!isWorkDate(workingDaysOf(settings), y, m, d, fresh) || isFullDayOff(dayTypeOf(fresh))) return
    const freshState = clockState(fresh, settings.shifts)
    if (freshState.kind !== state.kind) {
      setNow(t)
      return
    }
    if (freshState.kind === 'running') onDayChange(y, m, d, clockOut(fresh, settings.shifts, timeOf(t)))
    else if (freshState.kind === 'idle') onDayChange(y, m, d, clockIn(fresh, settings.shifts, timeOf(t)))
    setNow(t)
  }

  let line: string
  if (state.kind === 'running') {
    line = `Clocked in at ${state.start}${multi ? ` (shift ${state.block + 1})` : ''}`
  } else if (state.kind === 'idle') {
    line = multi ? `Fills in the start of shift ${state.block + 1}` : "Fills in today's start time"
  } else {
    line = "All of today's shifts are filled."
  }

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={state.kind === 'full'}
        className={
          state.kind === 'running'
            ? RUNNING_CLASSES
            : state.kind === 'full'
              ? `${IDLE_CLASSES} disabled:opacity-30 disabled:cursor-not-allowed`
              : IDLE_CLASSES
        }
      >
        {state.kind === 'running' ? 'Clock out' : 'Clock in'}
      </button>
      <span className="text-labels text-xs" aria-live="polite">
        {line}
      </span>
    </div>
  )
}
