import type { DayEntry, DayMap, Settings } from '../types'
import { blockHours } from '../hooks/useCalculations'

/** Heading for hours on activities that were deleted in Settings: their names are gone. */
export const OTHER_ACTIVITIES_LABEL = 'Other activities'

export interface ActivityColumn {
  label: string
  hoursOf: (entry: DayEntry) => number
}

/**
 * The columns one month needs in the PDF and the Excel file, so that every hour in a total has its column:
 * the chosen shifts and activities, and each one that is not chosen but still holds hours in this month.
 */
export function exportColumns(settings: Settings, monthData: DayMap, favIds: string[], daysInMonth: number): { shifts: number; activities: ActivityColumn[] } {
  const known = new Set(settings.activities.map(a => a.id))
  const used = new Set<string>()
  let shifts: number = settings.shifts
  for (let d = 1; d <= daysInMonth; d++) {
    const entry = monthData[d]
    if (!entry) continue
    entry.timeBlocks.forEach((block, i) => {
      if (blockHours(block) > 0) shifts = Math.max(shifts, i + 1)
    })
    for (const [id, hours] of Object.entries(entry.activityHours)) if (hours > 0) used.add(id)
  }
  const activities: ActivityColumn[] = settings.activities
    .filter(a => favIds.includes(a.id) || used.has(a.id))
    .map(a => ({ label: a.label, hoursOf: entry => entry.activityHours[a.id] || 0 }))
  if ([...used].some(id => !known.has(id))) {
    activities.push({
      label: OTHER_ACTIVITIES_LABEL,
      hoursOf: entry => Math.round(Object.entries(entry.activityHours).reduce((sum, [id, hours]) => (known.has(id) ? sum : sum + (hours || 0)), 0) * 100) / 100,
    })
  }
  return { shifts, activities }
}
