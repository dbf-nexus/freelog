export interface Activity {
  id: string
  label: string
  colour: string
}

export interface Flextime {
  enabled: boolean
  /** Contract hours per week, 1 to 80, at most two decimals. */
  hoursPerWeek: number
  /** First day that counts, "YYYY-MM-DD", local calendar. */
  startDate: string
  /** Balance before the start date, whole minutes, may be negative. */
  openingMinutes: number
}

export interface Settings {
  name: string
  company: string
  year: number
  monthlyTarget: number
  shifts: 1 | 2 | 3
  activities: Activity[]
  /** Working weekdays, 0 Sunday to 6 Saturday; absent means Monday to Friday. */
  workingDays?: number[]
  /** US dollars per hour; absent means no rate. */
  hourlyRate?: number
  /** Absent means the flextime account was never set up. */
  flextime?: Flextime
}

export interface TimeBlock {
  start: string // "HH:MM" or ""
  end: string   // "HH:MM" or ""
}

export type DayType = 'holiday' | 'dayoff' | 'halfday'

export interface DayEntry {
  timeBlocks: TimeBlock[]
  breakMinutes: number
  activityHours: Record<string, number>
  /** Absent means no mark. On a working day: holiday, dayoff or halfday. On a non-working day: workday (an extra working day). */
  dayType?: DayType | 'workday'
  /** Trimmed, at most 300 characters. Absent means no note. */
  note?: string
}

export interface DayMap {
  [day: number]: DayEntry
}

export interface MonthData {
  [month: number]: DayMap
}

export interface MonthFavourites {
  [month: number]: string[]
}
