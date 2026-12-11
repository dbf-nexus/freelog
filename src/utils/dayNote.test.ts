import { describe, it, expect } from 'vitest'
import type { DayEntry } from '../types'
import { NOTE_MAX, noteOf, withNote } from './dayNote'

const day = (): DayEntry => ({
  timeBlocks: [{ start: '09:00', end: '17:00' }],
  breakMinutes: 30,
  activityHours: { a1: 4 },
})
const raw = (v: unknown) => v as DayEntry

describe('NOTE_MAX', () => {
  it('is 300', () => expect(NOTE_MAX).toBe(300))
})

describe('noteOf', () => {
  it('gives the note', () => expect(noteOf({ ...day(), note: 'Client call' })).toBe('Client call'))
  it('trims', () => expect(noteOf({ ...day(), note: '  Eid  ' })).toBe('Eid'))
  it('gives undefined for blank, missing, non-string and null', () => {
    expect(noteOf({ ...day(), note: '   ' })).toBeUndefined()
    expect(noteOf({ ...day(), note: '' })).toBeUndefined()
    expect(noteOf(day())).toBeUndefined()
    expect(noteOf(raw({ ...day(), note: 7 }))).toBeUndefined()
    expect(noteOf(raw({ ...day(), note: null }))).toBeUndefined()
    expect(noteOf(raw(null))).toBeUndefined()
    expect(noteOf(undefined)).toBeUndefined()
  })
  it('cuts to 300', () => expect(noteOf({ ...day(), note: 'a'.repeat(301) })?.length).toBe(300))
  it('leaves HTML as text', () => expect(noteOf({ ...day(), note: '<b>x</b>' })).toBe('<b>x</b>'))
})

describe('withNote', () => {
  it('sets a trimmed note and keeps the other fields', () => {
    expect(withNote(day(), ' Design ')).toEqual({ ...day(), note: 'Design' })
  })
  it('removes the key for blank text', () => {
    expect('note' in withNote({ ...day(), note: 'x' }, '')).toBe(false)
    expect('note' in withNote({ ...day(), note: 'x' }, '  ')).toBe(false)
  })
  it('does not change the entry it is given', () => {
    const e = { ...day(), note: 'x' }
    withNote(e, '')
    expect(e.note).toBe('x')
  })
  it('keeps the dayType', () => {
    expect(withNote({ ...day(), dayType: 'holiday' }, 'Eid').dayType).toBe('holiday')
  })
  it('cuts to 300', () => expect(withNote(day(), 'b'.repeat(400)).note?.length).toBe(300))
})
