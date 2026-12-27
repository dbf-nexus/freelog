import { describe, it, expect } from 'vitest'
import { RELEASE_NOTES, compareMinor, notesToShow } from './releaseNotes'

const versions = (notes: readonly { version: string }[]) => notes.map(n => n.version)
const ALL = ['1.12', '1.11', '1.10', '1.9', '1.8', '1.7', '1.6', '1.5', '1.4', '1.3', '1.2', '1.1']

describe('compareMinor', () => {
  it('ignores the patch part', () => {
    expect(compareMinor('1.5.1', '1.5')).toBe(0)
  })
  it('orders by minor', () => {
    expect(compareMinor('1.4.0', '1.5')).toBeLessThan(0)
  })
  it('compares numbers, not strings', () => {
    expect(compareMinor('1.10', '1.9')).toBeGreaterThan(0)
  })
  it('counts unparseable as 0.0', () => {
    expect(compareMinor('x', '1.0')).toBeLessThan(0)
    expect(compareMinor('x', '0.0')).toBe(0)
  })
})

describe('notesToShow', () => {
  it('gives all notes, newest first, when the key is absent', () => {
    expect(versions(notesToShow(null, true))).toEqual(ALL)
  })
  it('gives 1.12, 1.11, 1.10, 1.9, 1.8, 1.7, 1.6, 1.5 and 1.4 to a user on 1.3.0', () => {
    expect(versions(notesToShow('1.3.0', true))).toEqual(['1.12', '1.11', '1.10', '1.9', '1.8', '1.7', '1.6', '1.5', '1.4'])
  })
  it('gives none when the seen version is 1.12.0 or 1.12.1', () => {
    expect(notesToShow('1.12.0', true)).toEqual([])
    expect(notesToShow('1.12.1', true)).toEqual([])
  })
  it('gives the 1.12 note to a user on 1.11.0 or 1.11.2', () => {
    expect(versions(notesToShow('1.11.0', true))).toEqual(['1.12'])
    expect(versions(notesToShow('1.11.2', true))).toEqual(['1.12'])
  })
  it('gives the 1.12, 1.11, 1.10, 1.9, 1.8, 1.7 and 1.6 notes to a user on 1.5.1', () => {
    expect(versions(notesToShow('1.5.1', true))).toEqual(['1.12', '1.11', '1.10', '1.9', '1.8', '1.7', '1.6'])
  })
  it('gives the 1.12, 1.11, 1.10, 1.9, 1.8 and 1.7 notes to a user on 1.6.0', () => {
    expect(versions(notesToShow('1.6.0', true))).toEqual(['1.12', '1.11', '1.10', '1.9', '1.8', '1.7'])
  })
  it('gives the 1.12, 1.11, 1.10, 1.9 and 1.8 notes to a user on 1.7.0', () => {
    expect(versions(notesToShow('1.7.0', true))).toEqual(['1.12', '1.11', '1.10', '1.9', '1.8'])
  })
  it('gives the 1.12, 1.11, 1.10 and 1.9 notes to a user on 1.8.0', () => {
    expect(versions(notesToShow('1.8.0', true))).toEqual(['1.12', '1.11', '1.10', '1.9'])
  })
  it('gives the 1.12, 1.11 and 1.10 notes to a user on 1.9.0', () => {
    expect(versions(notesToShow('1.9.0', true))).toEqual(['1.12', '1.11', '1.10'])
  })
  it('gives the 1.12 and 1.11 notes to a user on 1.10.0', () => {
    expect(versions(notesToShow('1.10.0', true))).toEqual(['1.12', '1.11'])
  })
  it('gives none when the seen version is newer', () => {
    expect(notesToShow('2.0.0', true)).toEqual([])
  })
  it('gives none during onboarding', () => {
    expect(notesToShow(null, false)).toEqual([])
    expect(notesToShow('1.0.0', false)).toEqual([])
  })
  it('treats an unparseable key as 0.0', () => {
    expect(versions(notesToShow('garbage', true))).toEqual(ALL)
  })
  it('gives none for an empty notes list', () => {
    expect(notesToShow('1.0.0', true, [])).toEqual([])
  })
})

describe('RELEASE_NOTES', () => {
  it('is newest first', () => {
    for (let i = 1; i < RELEASE_NOTES.length; i++) {
      expect(compareMinor(RELEASE_NOTES[i - 1].version, RELEASE_NOTES[i].version)).toBeGreaterThan(0)
    }
  })
  it('has a note for the running minor version', () => {
    expect(compareMinor(RELEASE_NOTES[0].version, __APP_VERSION__)).toBe(0)
  })
})
