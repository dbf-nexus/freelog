import { useState, useEffect, useCallback } from 'react'
import type { MonthData, DayEntry } from '../types'
import { readYear, writeDay, yearsWithData, isDataKey } from '../utils/yearStore'

const EMPTY: MonthData = {}

/**
 * Timesheet data per year. Keeps no copy of the data: every read goes to storage through
 * yearStore, and a version counter re-renders after a write here or in another tab.
 * `baseYear` is the base year from settings; while it is undefined (before onboarding) reads are {} and
 * writes are refused.
 */
export function useMonthData(baseYear: number | undefined) {
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isDataKey(e.key)) setVersion(v => v + 1)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const getYear = (year: number): MonthData =>
    baseYear === undefined ? EMPTY : readYear(localStorage, baseYear, year)

  const getYears = (): number[] =>
    baseYear === undefined ? [] : yearsWithData(localStorage, baseYear)

  const setDay = useCallback(
    (year: number, month: number, day: number, entry: DayEntry) => {
      if (baseYear === undefined) return
      writeDay(localStorage, baseYear, year, month, day, entry)
      setVersion(v => v + 1)
    },
    [baseYear],
  )

  return { getYear, getYears, setDay, version }
}
