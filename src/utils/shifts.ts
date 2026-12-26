import type { DayMap } from '../types'

/** The shifts one month shows in the table: the number in Settings, or more up to the last shift with a start or an end in this month. */
export function shownShifts(shifts: number, monthData: DayMap, daysInMonth: number): number {
  let shown = shifts
  for (let d = 1; d <= daysInMonth; d++) {
    monthData[d]?.timeBlocks.forEach((block, i) => {
      if (block.start !== '' || block.end !== '') shown = Math.max(shown, i + 1)
    })
  }
  return shown
}
