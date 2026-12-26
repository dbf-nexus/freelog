import { describe, expect, it } from 'vitest'
import type { DayMap, TimeBlock } from '../types'
import { shownShifts } from './shifts'

const block = (start: string, end: string): TimeBlock => ({ start, end })
const month = (...blocks: TimeBlock[]): DayMap => ({ 7: { timeBlocks: blocks, breakMinutes: 0, activityHours: {} } })
const first = block('08:00', '12:00')

describe('shownShifts', () => {
  it('is the number in Settings when nothing is hidden', () => {
    expect(shownShifts(2, {}, 31)).toBe(2)
    expect(shownShifts(1, month(first), 31)).toBe(1)
    expect(shownShifts(3, month(first), 31)).toBe(3)
  })

  it('keeps a switched-off shift that has times', () => {
    expect(shownShifts(1, month(first, block('13:00', '17:00')), 31)).toBe(2)
    expect(shownShifts(1, month(first, block('', ''), block('20:00', '21:00')), 31)).toBe(3)
  })

  it('keeps it with a start only and with an end only', () => {
    expect(shownShifts(1, month(first, block('13:00', '')), 31)).toBe(2)
    expect(shownShifts(1, month(first, block('', '17:00')), 31)).toBe(2)
  })

  it('drops it when both fields are empty', () => {
    expect(shownShifts(1, month(first, block('', '')), 31)).toBe(1)
  })

  it('takes a day without shifts', () => {
    expect(shownShifts(1, month(), 31)).toBe(1)
  })
})
