import { describe, it, expect } from 'vitest'
import { COUNTED_DAY_KEY, localDay, countEditToday, countOnboarding, getTracker } from './usage'

class MemoryStorage {
  map = new Map<string, string>()
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value))
  }
}

class ThrowingStorage {
  getItem(): string | null {
    throw new Error('getItem')
  }
  setItem(): void {
    throw new Error('setItem')
  }
}

function fakeTracker() {
  const calls: unknown[][] = []
  return {
    calls,
    track: (...args: unknown[]) => {
      calls.push(args)
    },
  }
}

const throwingTracker = {
  track: () => {
    throw new Error('track')
  },
}

describe('localDay', () => {
  it('uses the local calendar date', () => {
    expect(localDay(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
    expect(localDay(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
})

describe('getTracker', () => {
  it('returns undefined without a window', () => {
    expect(getTracker()).toBeUndefined()
  })
})

describe('countEditToday', () => {
  const day1 = new Date(2026, 11, 10, 9, 0)
  const day1Later = new Date(2026, 11, 10, 23, 59)
  const day2 = new Date(2026, 11, 11, 0, 1)

  it('with no tracker sends nothing and stores nothing', () => {
    const storage = new MemoryStorage()
    expect(countEditToday(storage, undefined, day1)).toBe(false)
    expect(storage.map.size).toBe(0)
  })

  it('counts once per local day', () => {
    const storage = new MemoryStorage()
    const tracker = fakeTracker()

    expect(countEditToday(storage, tracker, day1)).toBe(true)
    expect(tracker.calls).toEqual([['timesheet-edited']])
    expect(tracker.calls[0]).toHaveLength(1)
    expect(storage.getItem(COUNTED_DAY_KEY)).toBe('2026-12-10')

    expect(countEditToday(storage, tracker, day1Later)).toBe(false)
    expect(tracker.calls).toHaveLength(1)

    expect(countEditToday(storage, tracker, day2)).toBe(true)
    expect(tracker.calls).toEqual([['timesheet-edited'], ['timesheet-edited']])
    expect(storage.getItem(COUNTED_DAY_KEY)).toBe('2026-12-11')
  })

  it('stores nothing and does not throw when track throws', () => {
    const storage = new MemoryStorage()
    expect(() => countEditToday(storage, throwingTracker, day1)).not.toThrow()
    expect(countEditToday(storage, throwingTracker, day1)).toBe(false)
    expect(storage.getItem(COUNTED_DAY_KEY)).toBeNull()
  })

  it('does not throw when storage throws', () => {
    const tracker = fakeTracker()
    expect(() => countEditToday(new ThrowingStorage(), tracker, day1)).not.toThrow()
  })
})

describe('countOnboarding', () => {
  it('sends exactly one event with no data', () => {
    const tracker = fakeTracker()
    countOnboarding(tracker)
    expect(tracker.calls).toEqual([['onboarding-completed']])
  })

  it('does not throw without a tracker or with a throwing one', () => {
    expect(() => countOnboarding(undefined)).not.toThrow()
    expect(() => countOnboarding(throwingTracker)).not.toThrow()
  })
})
