import { describe, expect, it } from 'vitest'
import type { DayEntry, DayMap, Settings, TimeBlock } from '../types'
import { OTHER_ACTIVITIES_LABEL, exportColumns } from './exportColumns'

const settings = (shifts: 1 | 2 | 3 = 1): Settings => ({
  name: 'Alex Morgan',
  company: '',
  year: 2026,
  monthlyTarget: 160,
  shifts,
  activities: ['Design', 'Meetings', 'Calls'].map(label => ({ id: label.toLowerCase(), label, colour: '#e8c547' })),
})

const first: TimeBlock = { start: '08:00', end: '12:00' }
const day = (activityHours: Record<string, number>, ...timeBlocks: TimeBlock[]): DayEntry => ({ timeBlocks, breakMinutes: 0, activityHours })
const labels = (days: DayMap, chosen: string[]) => exportColumns(settings(), days, chosen, 31).activities.map(a => a.label)
const shiftsOf = (days: DayMap, shifts: 1 | 2 | 3 = 1) => exportColumns(settings(shifts), days, [], 31).shifts

describe('exportColumns, activities', () => {
  it('are the chosen ones when nothing is hidden', () => {
    expect(labels({}, ['calls', 'design'])).toEqual(['Design', 'Calls'])
    expect(labels({ 7: day({ design: 3 }) }, ['design'])).toEqual(['Design'])
  })

  it('include one that is not chosen but has hours, in the order of Settings', () => {
    expect(labels({ 7: day({ design: 3, meetings: 5 }) }, ['design', 'calls'])).toEqual(['Design', 'Meetings', 'Calls'])
  })

  it('leave out one that is not chosen and has no hours', () => {
    expect(labels({ 7: day({ design: 3, meetings: 0 }) }, ['design'])).toEqual(['Design'])
  })

  it('put a deleted activity last, without its name', () => {
    const { activities } = exportColumns(settings(), { 7: day({ design: 3, gone: 2 }) }, ['design'], 31)
    expect(activities.map(a => a.label)).toEqual(['Design', OTHER_ACTIVITIES_LABEL])
    expect(activities[1].hoursOf(day({ design: 3, gone: 2 }))).toBe(2)
    expect(activities[1].hoursOf(day({ design: 3 }))).toBe(0)
  })

  it('add two deleted activities in one column, rounded', () => {
    const entry = day({ gone: 0.1, lost: 0.2 })
    const { activities } = exportColumns(settings(), { 7: entry }, [], 31)
    expect(activities).toHaveLength(1)
    expect(activities[0].hoursOf(entry)).toBe(0.3)
  })
})

describe('exportColumns, shifts', () => {
  it('are the number in Settings when nothing is hidden', () => {
    expect(shiftsOf({})).toBe(1)
    expect(shiftsOf({ 7: day({}, first) }, 3)).toBe(3)
  })

  it('go up to the last switched-off shift with hours', () => {
    expect(shiftsOf({ 7: day({}, first, { start: '13:00', end: '17:00' }) })).toBe(2)
    expect(shiftsOf({ 7: day({}, first, { start: '', end: '' }, { start: '20:00', end: '21:00' }) })).toBe(3)
  })

  it('leave out a switched-off shift that counts no hours', () => {
    expect(shiftsOf({ 7: day({}, first, { start: '13:00', end: '' }) })).toBe(1)
    expect(shiftsOf({ 7: day({}, first, { start: '', end: '17:00' }) })).toBe(1)
  })

  it('include a switched-off shift over midnight', () => {
    expect(shiftsOf({ 7: day({}, first, { start: '22:00', end: '02:00' }) })).toBe(2)
  })
})
