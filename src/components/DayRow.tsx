import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import type { DayEntry, DayType, Activity, TimeBlock } from '../types'
import { calcTimeHours, calcActivityTotal, hasLongNight, isDiscrepancy } from '../hooks/useCalculations'
import { getDayName, getMonthName, isToday } from '../utils/dateUtils'
import { isWorkingDay } from '../utils/workingDays'
import { DAY_TYPE_LABEL, EXTRA_WORKDAY_LABEL, dayTypeOf, isExtraWorkday, isFullDayOff, withDayType } from '../utils/dayType'
import { noteOf, withNote } from '../utils/dayNote'
import DayNoteDialog from './DayNoteDialog'
import Tooltip from './Tooltip'

interface Props {
  year: number
  month: number
  day: number
  shifts: number
  workingDays: readonly number[]
  entry: DayEntry
  favouriteActivities: Activity[]
  onChange: (entry: DayEntry) => void
}

export default function DayRow({
  year,
  month,
  day,
  shifts,
  workingDays,
  entry,
  favouriteActivities,
  onChange,
}: Props) {
  const calendarOff = !isWorkingDay(workingDays, year, month, day)
  const extra = calendarOff && isExtraWorkday(entry)
  const weekend = calendarOff && !extra
  // A holiday or a day off looks like a weekend row, a half day off stays a working row; a non-working day can only be made an extra working day, which is a working row.
  const mark = calendarOff ? undefined : dayTypeOf(entry)
  const offDay = weekend || isFullDayOff(mark)
  const today = isToday(year, month, day)
  const discrepancy = isDiscrepancy(entry)
  // On a day off the times are not shown, so there is nothing to check there
  const longNight = !offDay && hasLongNight(entry)
  const timeSigma = calcTimeHours(entry)
  const actSigma = calcActivityTotal(entry)
  const hasAnyStart = entry.timeBlocks.some(b => b.start)
  const showEmptyHint = !offDay && !hasAnyStart && timeSigma === 0
  const dayName = getDayName(year, month, day)

  // Day type disclosure: a button with aria-expanded that shows four buttons on a working day and two on a non-working day, with aria-pressed
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const rowRef = useRef<HTMLTableRowElement>(null)

  // Day note: a dialog opened by the pencil button
  const note = noteOf(entry)
  const [noteOpen, setNoteOpen] = useState(false)
  const noteButtonRef = useRef<HTMLButtonElement>(null)
  const saveNote = (text: string) => {
    const next = withNote(entry, text)
    if (noteOf(next) !== note) onChange(next)
    setNoteOpen(false)
    noteButtonRef.current?.focus()
  }
  const cancelNote = () => {
    setNoteOpen(false)
    noteButtonRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onMouseDown = (e: MouseEvent) => {
      const row = rowRef.current
      if (row && !row.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [open])

  const onPickerKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || !open) return
    e.preventDefault()
    setOpen(false)
    buttonRef.current?.focus()
  }

  const chooseDayType = (type: DayType | 'workday' | undefined) => {
    onChange(withDayType(entry, type))
    setOpen(false)
    buttonRef.current?.focus()
  }

  const dayTypeChoices: { type: DayType | 'workday' | undefined; label: string }[] = calendarOff ? [
    { type: 'workday', label: EXTRA_WORKDAY_LABEL },
    { type: undefined, label: 'Weekend' },
  ] : [
    { type: 'holiday', label: DAY_TYPE_LABEL.holiday },
    { type: 'dayoff', label: DAY_TYPE_LABEL.dayoff },
    { type: 'halfday', label: DAY_TYPE_LABEL.halfday },
    { type: undefined, label: 'Working day' },
  ]

  const updateTimeBlock = useCallback(
    (blockIdx: number, field: keyof TimeBlock, value: string) => {
      const newBlocks = entry.timeBlocks.map((b, i) =>
        i === blockIdx ? { ...b, [field]: value } : b,
      )
      onChange({ ...entry, timeBlocks: newBlocks })
    },
    [entry, onChange],
  )

  const updateBreak = useCallback(
    (value: string) => {
      const num = value === '' ? 0 : parseInt(value, 10)
      if (isNaN(num) || num < 0) return
      onChange({ ...entry, breakMinutes: num })
    },
    [entry, onChange],
  )

  const updateActivity = useCallback(
    (actId: string, value: string) => {
      const num = value === '' ? 0 : parseFloat(value)
      if (isNaN(num) || num < 0) return
      onChange({
        ...entry,
        activityHours: { ...entry.activityHours, [actId]: num },
      })
    },
    [entry, onChange],
  )

  // Row background
  let rowBg = ''
  let rowText = 'text-body-text'
  let dateBorder = ''
  if (offDay) {
    rowBg = 'bg-surface-weekend'
    rowText = 'text-labels/50'
  } else if (today) {
    rowBg = 'bg-gold-tint'
  } else if (discrepancy) {
    rowBg = 'bg-amber-tint'
    dateBorder = 'border-l-2 border-l-gold-solid'
  }

  const cellPad = 'px-2 py-1.5'
  const inputClass =
    'w-full bg-transparent border border-surface-elevated rounded px-1.5 py-1 text-xs font-mono text-white text-center focus:outline-none focus:border-gold-solid transition-colors'

  return (
    <tr ref={rowRef} className={`${rowBg} ${rowText} border-b border-surface-elevated/50`}>
      {/* Date */}
      <td className={`${cellPad} ${dateBorder} text-xs font-mono whitespace-nowrap`}>
        {day}
        {today && (
          <span className="ml-1 text-[9px] bg-gold-solid text-deep-text px-1 rounded font-sans font-semibold">
            today
          </span>
        )}
        {mark === 'halfday' && (
          <span
            title="Half day off"
            aria-label="Half day off"
            className="ml-1 text-[9px] border border-gold-solid text-gold-solid px-1 rounded font-sans font-semibold"
          >
            ½ off
          </span>
        )}
        {extra && (
          <span
            title="Extra working day"
            aria-label="Extra working day"
            className="ml-1 text-[9px] border border-gold-solid text-gold-solid px-1 rounded font-sans font-semibold"
          >
            extra
          </span>
        )}
      </td>

      {/* Day name */}
      <td className={`${cellPad} text-xs`}>
        <div className="flex flex-wrap items-center gap-1" onKeyDown={onPickerKeyDown}>
          {dayName}
          {discrepancy && (
            <Tooltip text="Your total hours and activity hours don't match. Check this row." position="right">
              <span
                aria-label="Hours discrepancy"
                className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-gold-solid text-deep-text text-[9px] font-bold cursor-help leading-none"
              >
                !
              </span>
            </Tooltip>
          )}
          <span className="inline-flex items-center gap-1">
          <button
            ref={buttonRef}
            type="button"
            aria-label={`Day type for ${dayName} ${day}`}
            aria-expanded={open}
            onClick={() => setOpen(o => !o)}
            className={`px-1 rounded border border-surface-elevated text-[10px] leading-4 hover:text-gold-solid focus:outline-none focus-visible:border-gold-solid transition-colors ${open ? 'text-gold-solid' : 'text-labels'}`}
          >
            ⋯
          </button>
          <button
            ref={noteButtonRef}
            type="button"
            aria-label={note ? `Edit note for ${dayName} ${day}` : `Add note for ${dayName} ${day}`}
            onClick={() => setNoteOpen(true)}
            className={`inline-flex items-center justify-center h-[18px] px-1 rounded border focus:outline-none focus-visible:border-gold-solid transition-colors ${note ? 'border-gold-solid text-gold-solid' : 'border-surface-elevated text-labels hover:text-gold-solid'}`}
          >
            <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 2.5l2.5 2.5L5 13.5H2.5V11z" />
              <path d="M9.5 4l2.5 2.5" />
            </svg>
          </button>
          </span>
          {open && (
            <div role="group" aria-label="Day type" className="basis-full flex flex-col gap-1 mt-1 whitespace-nowrap">
              {dayTypeChoices.map(c => {
                const pressed = c.type === (calendarOff ? (extra ? 'workday' : undefined) : mark)
                return (
                  <button
                    key={c.label}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => chooseDayType(c.type)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] text-left focus:outline-none focus-visible:border-gold-solid transition-colors ${pressed ? 'border-gold-solid text-gold-solid' : 'border-surface-elevated text-labels hover:text-gold-solid'}`}
                  >
                    {c.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
        {discrepancy && (
          <span className="mobile-hint">Hours don't match. Check activities</span>
        )}
        {noteOpen &&
          createPortal(
            <DayNoteDialog
              title={`Note for ${dayName} ${day} ${getMonthName(month)}`}
              note={note ?? ''}
              onSave={saveNote}
              onCancel={cancelNote}
            />,
            document.body,
          )}
      </td>

      {/* Shift blocks */}
      {Array.from({ length: shifts }, (_, i) => {
        const block = entry.timeBlocks[i] ?? { start: '', end: '' }
        return offDay ? (
          <td key={i} colSpan={2} className={`${cellPad} text-center text-xs`}>
            {i === 0 && (mark ? DAY_TYPE_LABEL[mark] : 'Weekend')}
          </td>
        ) : (
          <Fragment key={i}>
            <td className={cellPad}>
              <input
                type="time"
                value={block.start}
                onChange={e => updateTimeBlock(i, 'start', e.target.value)}
                className={inputClass}
              />
            </td>
            <td className={cellPad}>
              <input
                type="time"
                value={block.end}
                onChange={e => updateTimeBlock(i, 'end', e.target.value)}
                className={inputClass}
              />
            </td>
          </Fragment>
        )
      })}

      {/* Break */}
      <td className={cellPad}>
        {!offDay && (
          <input
            type="number"
            min={0}
            step={5}
            value={entry.breakMinutes || ''}
            onChange={e => updateBreak(e.target.value)}
            placeholder="0"
            className={inputClass}
          />
        )}
      </td>

      {/* Total Hours */}
      <td className={`${cellPad} text-xs font-mono text-center font-medium ${timeSigma > 0 ? 'text-white' : ''}`}>
        {timeSigma > 0 ? (
          longNight ? (
            <>
              <span className="inline-flex items-center gap-1">
                {timeSigma.toFixed(2)}
                <Tooltip text="A shift here runs into the next day and is longer than 12 hours. Check its start and end." position="right">
                  <span
                    aria-label="Long night shift"
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-gold-solid text-gold-solid text-[9px] font-bold cursor-help leading-none"
                  >
                    ?
                  </span>
                </Tooltip>
              </span>
              <span className="mobile-hint" style={{ color: '#e8c547' }}>Over 12 h. Check times</span>
            </>
          ) : (
            timeSigma.toFixed(2)
          )
        ) : showEmptyHint ? (
          <span className="mobile-hint-inline">← enter times</span>
        ) : (
          ''
        )}
      </td>

      {/* Activity columns */}
      {favouriteActivities.map(act => {
        const value = entry.activityHours[act.id] || 0
        if (offDay) {
          // A marked or non-working day keeps its hours: shown as text, changed by making it a working day again
          return (
            <td key={act.id} className={`${cellPad} text-xs font-mono text-center`}>
              {value > 0 ? value.toFixed(2) : ''}
            </td>
          )
        }
        return (
          <td key={act.id} className={cellPad}>
            <input
              type="number"
              min={0}
              step={0.25}
              value={entry.activityHours[act.id] || ''}
              onChange={e => updateActivity(act.id, e.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </td>
        )
      })}

      {/* Activity Sigma */}
      <td className={`${cellPad} text-xs font-mono text-center font-medium ${actSigma > 0 ? 'text-white' : ''}`}>
        {actSigma > 0 ? actSigma.toFixed(2) : ''}
      </td>
    </tr>
  )
}
