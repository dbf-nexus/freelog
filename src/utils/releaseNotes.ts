export interface ReleaseNote {
  version: string
  items: readonly string[]
}

export const SEEN_VERSION_KEY = 'freelog_seen_version'

export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: '1.12',
    items: [
      'Night shifts now count. When a shift ends after midnight, for example 22:00 to 02:00, its hours belong to the day it started. A shift with only a start or only an end counts nothing until you fill in both. If you entered such shifts before, the totals of those months can change.',
    ],
  },
  {
    version: '1.11',
    items: [
      'New: a flextime account. Turn it on in Settings with your contract hours per week, and a new card shows how many hours you are ahead (+) or behind (-). Days off and holidays do not count against you, and the balance runs on from month to month.',
    ],
  },
  {
    version: '1.10',
    items: [
      'Work on a weekend day, for example a Saturday: click the ⋯ button next to the day and choose Extra working day. You can enter your hours there, they count in your hours logged and hours remaining, and the day counts in your working days left.',
    ],
  },
  {
    version: '1.9',
    items: [
      'Mark a working day as a half day off with the ⋯ button next to the day. It counts as half a day in your working days left, and you can still enter your hours for the half you work.',
    ],
  },
  {
    version: '1.8',
    items: [
      'Clock in and clock out with one button above the timesheet: Freelog fills in today\'s start and end time for you, in the next free shift. A running session stays when you reload or close the page.',
    ],
  },
  {
    version: '1.7',
    items: [
      'Add a short note to any day with the pencil button next to the day, for example what you worked on. A day with a note shows the pencil in gold. Notes stay in your browser and are part of your backups.',
    ],
  },
  {
    version: '1.6',
    items: [
      'Set your hourly rate in Settings and the new Earnings card shows what you earned this month, from the hours of your start and end times. Leave the rate empty and the card stays hidden.',
    ],
  },
  {
    version: '1.5',
    items: [
      'Choose your working days in Settings, for example Sunday to Thursday. "Working days left" and "Avg hrs/day needed" follow your choice.',
      'Hours already entered on a day keep counting when it is no longer a working day, in your totals and in your PDF and Excel exports.',
    ],
  },
  {
    version: '1.4',
    items: [
      'Mark a working day as a holiday or a day off with the ⋯ button next to the day. Your monthly target stays and the hours per day needed adjust.',
    ],
  },
  {
    version: '1.3',
    items: [
      'Freelog now counts visits and daily use anonymously, without cookies. Your timesheet data never leaves your browser.',
    ],
  },
  {
    version: '1.2',
    items: [
      'Switch between years at the top of the page. Each year is kept on its own, so your 2026 timesheet stays as it is when 2027 starts.',
    ],
  },
  {
    version: '1.1',
    items: [
      'The version number in the footer, and a link to request a feature.',
    ],
  },
]

function parseMinor(v: string): [number, number] {
  const m = /^\s*(\d+)\.(\d+)(?:\.\d+)?\s*$/.exec(v)
  return m ? [Number(m[1]), Number(m[2])] : [0, 0]
}

/** Compares "major.minor[.patch]" by major and minor only: negative, 0 or positive. Unparseable counts as 0.0. */
export function compareMinor(a: string, b: string): number {
  const [aMajor, aMinor] = parseMinor(a)
  const [bMajor, bMinor] = parseMinor(b)
  return aMajor !== bMajor ? aMajor - bMajor : aMinor - bMinor
}

/** The notes to show on load. No settings (onboarding) wins; an absent key gives all notes. Never throws. */
export function notesToShow(
  seen: string | null,
  hasSettings: boolean,
  notes: readonly ReleaseNote[] = RELEASE_NOTES,
): readonly ReleaseNote[] {
  if (!hasSettings) return []
  const seenVersion = seen ?? '0.0'
  return notes.filter(n => compareMinor(n.version, seenVersion) > 0)
}
