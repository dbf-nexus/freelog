import { useEffect, useState } from 'react'
import type { Settings, MonthData, DayEntry } from '../types'
import { clockState, clockIn, clockOut, runningSinceYesterday, timeOf } from '../utils/clock'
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

  const multi = settings.shifts > 1

  /** The day at `date` with its entry, and whether its times can be entered. */
  const dayAt = (date: Date) => {
    const y = date.getFullYear()
    const m = date.getMonth()
    const d = date.getDate()
    const entry = getYear(y)[m]?.[d]
    return { y, m, d, entry, open: isWorkDate(workingDaysOf(settings), y, m, d, entry) && !isFullDayOff(dayTypeOf(entry)) }
  }

  /** What the button does at `t`. A shift running today comes first, then one still running from yesterday evening. */
  const read = (t: Date) => {
    const today = dayAt(t)
    const state = today.open ? clockState(today.entry, settings.shifts) : null
    if (state?.kind !== 'running') {
      const yesterday = dayAt(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1))
      const night = yesterday.open ? runningSinceYesterday(yesterday.entry, today.entry, settings.shifts, timeOf(t)) : null
      if (night) return { today, state, yesterday, night }
    }
    return { today, state, yesterday: null, night: null }
  }

  const { today, state, yesterday, night } = read(now)
  const inView = (day: { y: number; m: number }) => day.y === year && day.m === month
  const running = night !== null || state?.kind === 'running'
  if (!(inView(today) && (state !== null || night !== null)) && !(yesterday && inView(yesterday))) return null

  /** Clocks in today, or ends the running shift, unless the day has changed under the button since it was drawn. */
  const handleClick = (action: 'main' | 'today') => {
    const t = new Date()
    const time = timeOf(t)
    const fresh = read(t)
    setNow(t)
    if ((fresh.night === null) !== (night === null) || fresh.state?.kind !== state?.kind) return
    if (action === 'main' && fresh.night) {
      const { y, m, d, entry } = fresh.yesterday
      onDayChange(y, m, d, clockOut(entry, settings.shifts, time))
      return
    }
    const { y, m, d, entry } = fresh.today
    if (fresh.state?.kind === 'running') onDayChange(y, m, d, clockOut(entry, settings.shifts, time))
    else if (fresh.state?.kind === 'idle') onDayChange(y, m, d, clockIn(entry, settings.shifts, time))
  }

  const shiftName = (block: number) => (multi ? ` (shift ${block + 1})` : '')
  let line: string
  if (night) line = `Clocked in yesterday at ${night.start}${shiftName(night.block)}`
  else if (state?.kind === 'running') line = `Clocked in at ${state.start}${shiftName(state.block)}`
  else if (state?.kind === 'idle') line = multi ? `Fills in the start of shift ${state.block + 1}` : "Fills in today's start time"
  else line = "All of today's shifts are filled."
  const full = !running && state?.kind === 'full'

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
      <button
        type="button"
        // The second click of a double click would start a new shift right after clocking out
        onClick={e => { if (e.detail < 2) handleClick('main') }}
        disabled={full}
        className={running ? RUNNING_CLASSES : full ? `${IDLE_CLASSES} disabled:opacity-30 disabled:cursor-not-allowed` : IDLE_CLASSES}
      >
        {running ? 'Clock out' : 'Clock in'}
      </button>
      <span className="text-labels text-xs" aria-live="polite">
        {line}
      </span>
      {night && state?.kind === 'idle' && inView(today) && (
        <button
          type="button"
          onClick={() => handleClick('today')}
          className="py-1 text-labels text-xs underline underline-offset-2 hover:text-gold-solid transition-colors"
        >
          Start a new shift today
        </button>
      )}
    </div>
  )
}
