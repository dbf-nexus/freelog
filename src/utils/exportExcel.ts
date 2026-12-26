import * as XLSX from 'xlsx-js-style'
import type { Settings, MonthData, MonthFavourites } from '../types'
import { getDaysInMonth, getDayName, getMonthName } from './dateUtils'
import { calcTimeHours, calcActivityTotal } from '../hooks/useCalculations'
import { exportColumns } from './exportColumns'
import { DAY_TYPE_LABEL, EXTRA_WORKDAY_LABEL, dayTypeOf } from './dayType'
import { isWorkDate, isWorkingDay, workingDaysOf } from './workingDays'

export function exportExcel(
  settings: Settings,
  yearData: MonthData,
  favourites: MonthFavourites,
  year: number,
) {
  const wb = XLSX.utils.book_new()
  const wd = workingDaysOf(settings)

  for (let m = 0; m < 12; m++) {
    const monthName = getMonthName(m)
    const daysInMonth = getDaysInMonth(year, m)
    const monthData = yearData[m] ?? {}
    const favIds = favourites[m] ?? []
    const columns = exportColumns(settings, monthData, favIds, daysInMonth)

    const rows: (string | number)[][] = []

    // Header rows
    const title = settings.company
      ? `Freelog: ${settings.name}, ${settings.company}`
      : `Freelog: ${settings.name}`
    rows.push([title])
    rows.push([`${monthName} ${year}, Goal: ${settings.monthlyTarget}h`])
    rows.push([]) // blank row

    // Column headers
    const headers: string[] = ['Date', 'Day']
    for (let s = 0; s < columns.shifts; s++) {
      headers.push(columns.shifts > 1 ? `Start ${s + 1}` : 'Start')
      headers.push(columns.shifts > 1 ? `End ${s + 1}` : 'End')
    }
    headers.push('Break (min)', 'Total Hours')
    for (const act of columns.activities) {
      headers.push(act.label)
    }
    headers.push('Activity Total')
    rows.push(headers)

    // Day rows
    let monthTimeTotal = 0
    let monthActTotal = 0
    const monthActTotals = columns.activities.map(() => 0)

    for (let d = 1; d <= daysInMonth; d++) {
      const entry = monthData[d]
      const working = isWorkDate(wd, year, m, d, entry)
      const extra = working && !isWorkingDay(wd, year, m, d)
      // A marked working day names the mark in the Day column, an extra working day names itself
      const mark = working ? dayTypeOf(entry) : undefined
      const label = mark ? DAY_TYPE_LABEL[mark] : extra ? EXTRA_WORKDAY_LABEL : undefined
      const dayName = label ? `${getDayName(year, m, d)} (${label})` : getDayName(year, m, d)

      // Data wins over the calendar: only a day without an entry is an empty row
      if (!entry) {
        const row: (string | number)[] = [d, dayName]
        // Fill remaining cols empty
        const emptyCols = columns.shifts * 2 + 1 + 1 + columns.activities.length + 1
        for (let c = 0; c < emptyCols; c++) row.push('')
        rows.push(row)
        continue
      }

      const row: (string | number)[] = [d, dayName]
      for (let s = 0; s < columns.shifts; s++) {
        const block = entry.timeBlocks[s]
        row.push(block?.start || '')
        row.push(block?.end || '')
      }
      row.push(entry.breakMinutes || '')

      const timeH = calcTimeHours(entry)
      row.push(timeH > 0 ? timeH : '')
      monthTimeTotal += timeH

      for (const [i, act] of columns.activities.entries()) {
        const h = act.hoursOf(entry)
        row.push(h > 0 ? h : '')
        monthActTotals[i] += h
      }

      const actH = calcActivityTotal(entry)
      row.push(actH > 0 ? actH : '')
      monthActTotal += actH

      rows.push(row)
    }

    // Total row
    const totalRow: (string | number)[] = ['MONTHLY TOTAL', '']
    for (let s = 0; s < columns.shifts; s++) {
      totalRow.push('', '')
    }
    totalRow.push('') // break
    totalRow.push(Math.round(monthTimeTotal * 100) / 100)
    for (const t of monthActTotals) {
      totalRow.push(t > 0 ? Math.round(t * 100) / 100 : '')
    }
    totalRow.push(Math.round(monthActTotal * 100) / 100)
    rows.push(totalRow)

    const ws = XLSX.utils.aoa_to_sheet(rows)

    // Bold header row (row index 3 = column labels)
    const headerRowIdx = 3
    for (let c = 0; c < headers.length; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: headerRowIdx, c })
      if (ws[cellRef]) {
        ws[cellRef].s = { font: { bold: true } }
      }
    }

    // Auto-width columns
    const colWidths = headers.map((h, i) => {
      let max = h.length
      for (const row of rows) {
        const v = row[i]
        if (v !== undefined && v !== null) {
          max = Math.max(max, String(v).length)
        }
      }
      return { wch: Math.min(max + 2, 20) }
    })
    ws['!cols'] = colWidths

    XLSX.utils.book_append_sheet(wb, ws, monthName)
  }

  const fileName = `Freelog_${settings.name.replace(/\s+/g, '_')}_${year}.xlsx`
  XLSX.writeFile(wb, fileName)
}
