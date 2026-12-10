// Anonymous usage counting with Umami Cloud. An event never carries data:
// no names, companies, activities, hours, dates of entries or query strings.

export const COUNTED_DAY_KEY = 'freelog_counted_day'

export type Tracker = { track: (eventName: string) => unknown } | undefined
type DayStorage = Pick<Storage, 'getItem' | 'setItem'>

/** The local calendar date as YYYY-MM-DD. */
export function localDay(now: Date): string {
  const y = String(now.getFullYear()).padStart(4, '0')
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** The tracker if the Umami script has loaded, else undefined. Never throws. */
export function getTracker(): Tracker {
  try {
    if (typeof window === 'undefined') return undefined
    const umami = window.umami
    return typeof umami?.track === 'function' ? umami : undefined
  } catch {
    return undefined
  }
}

/** Sends `onboarding-completed` once. No data. Never throws. */
export function countOnboarding(tracker: Tracker): void {
  if (!tracker) return
  try {
    tracker.track('onboarding-completed')
  } catch {
    // Counting must never break the app
  }
}

/**
 * Sends `timesheet-edited` if it was not sent today in this browser, then stores today.
 * Returns true if it called track. With no tracker it sends nothing and stores nothing.
 * If `track` throws, it stores nothing. Never throws.
 */
export function countEditToday(storage: DayStorage, tracker: Tracker, now: Date = new Date()): boolean {
  if (!tracker) return false
  const today = localDay(now)
  try {
    if (storage.getItem(COUNTED_DAY_KEY) === today) return false
  } catch {
    // A storage that cannot be read: count, the worst case is one extra event
  }
  try {
    tracker.track('timesheet-edited')
  } catch {
    return false
  }
  try {
    storage.setItem(COUNTED_DAY_KEY, today)
  } catch {
    // A storage that cannot be written: nothing to do
  }
  return true
}
