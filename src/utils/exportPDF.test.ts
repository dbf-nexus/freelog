import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Settings, MonthData } from '../types'
import { exportPDF } from './exportPDF'

const YEAR = 2026
const DEC = 11

function settingsWith(shifts: number, activities: number, more: Partial<Settings> = {}): Settings {
  return {
    name: 'Alex Morgan',
    company: '',
    year: YEAR,
    monthlyTarget: 160,
    shifts,
    activities: Array.from({ length: activities }, (_, i) => ({ id: `a${i}`, label: `Activity ${i}`, colour: '#e8c547' })),
    ...more,
  } as Settings
}

/** A day with one block that starts at 00:00 and lasts the given minutes. */
function day(minutes: number, activityHours: Record<string, number> = {}) {
  const two = (n: number) => String(n).padStart(2, '0')
  return { timeBlocks: [{ start: '00:00', end: `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}` }], breakMinutes: 0, activityHours }
}

/** Runs the export with a stand-in for the print window and returns the page it writes. */
function page(settings: Settings, days: Record<number, unknown> = {}, chosen = settings.activities.map(a => a.id)): string {
  let html = ''
  const open = () => ({ document: { write: (s: string) => { html += s }, close: () => {} }, focus: () => {} })
  vi.stubGlobal('window', { open })
  exportPDF(settings, { [DEC]: days } as MonthData, { [DEC]: chosen }, DEC, YEAR)
  return html
}

const spans = (cells: string[]) => cells.reduce((sum, cell) => sum + Number(/colspan="(\d+)"/.exec(cell)?.[1] ?? 1), 0)
const totalRow = (html: string) => /<tr class="total-row">.*?<\/tr>/s.exec(html)![0]
const cellsOf = (row: string) => (row.match(/<td.*?<\/td>/gs) ?? [])
const textOf = (cell: string) => cell.replace(/<[^>]+>/g, '').trim()
const rowOf = (html: string, date: string) => (html.match(/<tr[^>]*>.*?<\/tr>/gs) ?? []).find(r => r.includes(`${date}`))!
const summary = (html: string, label: string) => new RegExp(`${label}</div><div class="val">(.*?)</div>`).exec(html)![1]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 10, 9))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('exportPDF, monthly total row', () => {
  for (const shifts of [1, 2, 3]) {
    for (const activities of [0, 1, 3]) {
      it(`lines up with the header for ${shifts} shifts and ${activities} activities`, () => {
        const html = page(settingsWith(shifts, activities), { 7: day(505) })
        const headers = (html.match(/<th>.*?<\/th>/gs) ?? []).map(textOf)
        const cells = cellsOf(totalRow(html))
        expect(headers).toHaveLength(2 + shifts * 2 + 2 + activities + 1)
        expect(spans(cells)).toBe(headers.length)
        expect(spans(cells.slice(0, 1))).toBe(headers.indexOf('Total Hours'))
        expect(textOf(cells[1])).toBe('8.42')
      })
    }
  }
})

describe('exportPDF, print button', () => {
  it('stands in a bar of its own before the header', () => {
    const html = page(settingsWith(1, 1))
    const bar = html.indexOf('<div class="toolbar no-print"><button class="print-btn" onclick="window.print()">Save as PDF</button></div>')
    expect(bar).toBeGreaterThan(-1)
    expect(bar).toBeLessThan(html.indexOf('<div class="page-header">'))
    expect(html).toContain('@media screen { body { padding-top: 54px; } }')
  })

  it('stays off the printed page', () => {
    expect(page(settingsWith(1, 1))).toContain('@media print { .no-print { display: none; } }')
  })
})

describe('exportPDF, hours remaining', () => {
  it('prints two decimals at most', () => {
    const html = page(settingsWith(1, 0), { 7: day(505), 8: day(1140) })
    expect(summary(html, 'Total logged')).toBe('27.42h')
    expect(summary(html, 'Hours remaining')).toBe('132.58h')
  })

  it('prints whole hours without decimals', () => {
    const html = page(settingsWith(1, 0), { 7: day(1200), 8: day(1200) })
    expect(summary(html, 'Hours remaining')).toBe('120h')
  })

  it('prints 0 when the goal is passed', () => {
    const html = page(settingsWith(1, 0, { monthlyTarget: 10 }), { 7: day(1200) })
    expect(summary(html, 'Hours remaining')).toBe('0h')
  })

  it('does not change the hours per day needed', () => {
    // 96.65 h logged; from Wednesday 23 December 7 working days are left
    vi.setSystemTime(new Date(2026, 11, 23, 9))
    const html = page(settingsWith(1, 0), { 1: day(1200), 2: day(1200), 3: day(1200), 4: day(1200), 7: day(999) })
    expect(summary(html, 'Total logged')).toBe('96.65h')
    expect(summary(html, 'Working days left')).toBe('7')
    expect(summary(html, 'Avg hrs/day needed')).toBe('9h')
  })
})

describe('exportPDF, hours per activity', () => {
  it('prints a day with two decimals, like the total', () => {
    const html = page(settingsWith(1, 2), { 7: day(501, { a0: 8.35 }) })
    const cells = cellsOf(rowOf(html, '07.12.')).map(textOf)
    expect(cells.slice(-3)).toEqual(['8.35', '', '8.35'])
    expect(cellsOf(totalRow(html)).map(textOf).slice(-3)).toEqual(['8.35', '', '8.35'])
  })

  it('prints whole hours with two decimals', () => {
    const html = page(settingsWith(1, 1), { 7: day(480, { a0: 8 }) })
    expect(cellsOf(rowOf(html, '07.12.')).map(textOf).slice(-2)).toEqual(['8.00', '8.00'])
  })
})

describe('exportPDF, headings and names', () => {
  it('lets a heading wrap, so that a wide table keeps its last column on paper', () => {
    const rule = /\n {2}th \{(.*?)\}/.exec(page(settingsWith(1, 1)))![1]
    expect(rule).toContain('white-space: normal;')
    expect(rule).toContain('overflow-wrap: break-word;')
  })

  it('escapes a name', () => {
    const html = page(settingsWith(1, 1, { name: 'Alex <b>Morgan</b>' }))
    expect(html).toContain('Alex &lt;b&gt;Morgan&lt;/b&gt;')
    expect(html).not.toContain('<b>Morgan')
  })
})

describe('exportPDF, hidden hours', () => {
  it('has a column for every counted hour', () => {
    const settings = settingsWith(1, 2)
    settings.activities[1].label = 'Calls <b>'
    const entry = {
      timeBlocks: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }],
      breakMinutes: 0,
      activityHours: { a0: 3, a1: 4.7, gone: 0.1, lost: 0.2 },
    }
    const html = page(settings, { 7: entry }, ['a0'])
    const headers = (html.match(/<th>.*?<\/th>/gs) ?? []).map(h => h.slice(4, -5))
    expect(headers).toEqual(['Date', 'Day', 'Start 1', 'End 1', 'Start 2', 'End 2', 'Break (min)', 'Total Hours', 'Activity 0', 'Calls &lt;b&gt;', 'Other activities', 'Activity Total'])
    const total = cellsOf(totalRow(html))
    expect(spans(total)).toBe(headers.length)
    expect(total.map(textOf)).toEqual(['MONTHLY TOTAL', '8.00', '3.00', '4.70', '0.30', '8.00'])
    expect(cellsOf(rowOf(html, '07.12.')).map(textOf)).toEqual(['07.12.', 'Mon', '08:00', '12:00', '13:00', '17:00', '', '8.00', '3.00', '4.70', '0.30', '8.00'])
    expect(cellsOf(rowOf(html, '08.12.'))).toHaveLength(headers.length)
  })
})

describe('exportPDF, night shifts', () => {
  it('prints the hours on the day the shift starts, and none for an end only', () => {
    const block = (start: string, end: string) => ({ timeBlocks: [{ start, end }], breakMinutes: 0, activityHours: {} })
    const html = page(settingsWith(1, 0), { 7: block('22:00', '02:00'), 8: block('', '17:00') })
    expect(cellsOf(rowOf(html, '07.12.')).map(textOf)).toEqual(['07.12.', 'Mon', '22:00', '02:00', '', '4.00', ''])
    expect(cellsOf(rowOf(html, '08.12.')).map(textOf)).toEqual(['08.12.', 'Tue', '', '17:00', '', '', ''])
    expect(textOf(cellsOf(totalRow(html))[1])).toBe('4.00')
  })
})
