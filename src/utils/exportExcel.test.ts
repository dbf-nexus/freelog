import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DayEntry, MonthData, Settings } from '../types'

const written: { wb?: import('xlsx-js-style').WorkBook } = {}
vi.mock('xlsx-js-style', async original => {
  const actual = await original<typeof import('xlsx-js-style') & { default?: typeof import('xlsx-js-style') }>()
  return { utils: (actual.default ?? actual).utils, writeFile: (wb: import('xlsx-js-style').WorkBook) => { written.wb = wb } }
})

const XLSX = await import('xlsx-js-style')
const { exportExcel } = await import('./exportExcel')

const settings: Settings = {
  name: 'Alex Morgan',
  company: '',
  year: 2026,
  monthlyTarget: 160,
  shifts: 1,
  activities: [
    { id: 'design', label: 'Design', colour: '#e8c547' },
    { id: 'meetings', label: 'Meetings', colour: '#e8c547' },
  ],
}

const first = { start: '08:00', end: '12:00' }
const hidden: DayEntry = {
  timeBlocks: [first, { start: '13:00', end: '17:00' }],
  breakMinutes: 0,
  activityHours: { design: 3, meetings: 4.7, gone: 0.1, lost: 0.2 },
}
const plain: DayEntry = { timeBlocks: [first], breakMinutes: 0, activityHours: { design: 4 } }

/** The rows of one month, from the headings down. */
function sheet(data: MonthData, name: string): (string | number)[][] {
  exportExcel(settings, data, { 10: ['design'], 11: ['design'] }, 2026)
  return XLSX.utils.sheet_to_json<(string | number)[]>(written.wb!.Sheets[name], { header: 1, defval: '' }).slice(3)
}

beforeEach(() => { written.wb = undefined })

describe('exportExcel, hidden hours', () => {
  const data: MonthData = { 10: { 6: plain }, 11: { 7: hidden } }

  it('has a column for every counted hour', () => {
    const rows = sheet(data, 'December')
    expect(rows[0]).toEqual(['Date', 'Day', 'Start 1', 'End 1', 'Start 2', 'End 2', 'Break (min)', 'Total Hours', 'Design', 'Meetings', 'Other activities', 'Activity Total'])
    expect(rows[7]).toEqual([7, 'Mon', '08:00', '12:00', '13:00', '17:00', '', 8, 3, 4.7, 0.3, 8])
    expect(rows[32]).toEqual(['MONTHLY TOTAL', '', '', '', '', '', '', 8, 3, 4.7, 0.3, 8])
    for (const row of rows) expect(row).toHaveLength(12)
  })

  it('leaves a month with nothing hidden as it was', () => {
    const rows = sheet(data, 'November')
    expect(rows[0]).toEqual(['Date', 'Day', 'Start', 'End', 'Break (min)', 'Total Hours', 'Design', 'Activity Total'])
    expect(rows[6]).toEqual([6, 'Fri', '08:00', '12:00', '', 4, 4, 4])
  })
})

describe('exportExcel, night shifts', () => {
  it('has the hours on the day the shift starts, and none for an end only', () => {
    const block = (start: string, end: string): DayEntry => ({ timeBlocks: [{ start, end }], breakMinutes: 0, activityHours: {} })
    const rows = sheet({ 11: { 7: block('22:00', '02:00'), 8: block('', '17:00') } }, 'December')
    expect(rows[7]).toEqual([7, 'Mon', '22:00', '02:00', '', 4, '', ''])
    expect(rows[8]).toEqual([8, 'Tue', '', '17:00', '', '', '', ''])
    expect(rows[32][5]).toBe(4)
  })
})
