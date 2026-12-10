import { useEffect, useCallback, useRef, useState } from 'react'
import { useSettings } from './hooks/useSettings'
import { useMonthData } from './hooks/useMonthData'
import { useFavourites } from './hooks/useFavourites'
import { useToast } from './hooks/useToast'
import OnboardingWizard from './components/OnboardingWizard'
import MainView from './components/MainView'
import ToastContainer from './components/Toast'
import InstallBanner from './components/InstallBanner'
import WhatsNew from './components/WhatsNew'
import { RELEASE_NOTES, SEEN_VERSION_KEY, notesToShow } from './utils/releaseNotes'
import type { ReleaseNote } from './utils/releaseNotes'
import { triggerBackupDownload } from './utils/backup'
import { readYear, clearAll, isValidYear } from './utils/yearStore'
import { countEditToday, countOnboarding, getTracker } from './utils/usage'
import type { DayEntry, Settings } from './types'

// Lazy-loaded to keep initial bundle small
const loadExportExcel = () => import('./utils/exportExcel')
const loadExportPDF = () => import('./utils/exportPDF')

function App() {
  const { settings, setSettings, updateSettings } = useSettings()
  const [whatsNew, setWhatsNew] = useState<readonly ReleaseNote[] | null>(() => {
    const notes = notesToShow(localStorage.getItem(SEEN_VERSION_KEY), settings !== null)
    return notes.length > 0 ? notes : null
  })
  const { getYear, getYears, setDay } = useMonthData(settings?.year)
  const { favourites, setMonthFavourites } = useFavourites()
  const { toasts, addToast, dismissToast } = useToast()
  const backupChecked = useRef(false)
  const prefillHandled = useRef(false)

  const handleToast = useCallback(
    (message: string, options?: { action?: { label: string; onClick: () => void }; duration?: number }) => {
      addToast(message, options)
    },
    [addToast],
  )

  const handleDayChange = useCallback(
    (year: number, month: number, day: number, entry: DayEntry) => {
      setDay(year, month, day, entry)
      countEditToday(localStorage, getTracker())
    },
    [setDay],
  )

  // Backup reminder - once per session on mount
  useEffect(() => {
    if (backupChecked.current || !settings) return
    backupChecked.current = true

    const lastBackup = localStorage.getItem('freelog_backup_date')
    let daysAgo = -1
    if (lastBackup) {
      const diff = Date.now() - new Date(lastBackup).getTime()
      daysAgo = Math.floor(diff / (1000 * 60 * 60 * 24))
    }

    // Auto-backup on Mondays when enabled
    const autoEnabled = localStorage.getItem('freelog_auto_backup_enabled') === 'true'
    const today = new Date()
    const isMonday = today.getDay() === 1
    const alreadyRanToday =
      localStorage.getItem('freelog_auto_backup_ran') === today.toDateString()

    if (autoEnabled && isMonday && !alreadyRanToday) {
      triggerBackupDownload()
      localStorage.setItem('freelog_auto_backup_ran', today.toDateString())
      addToast('Auto-backup downloaded. Monday backup complete.')
      return
    }

    if (daysAgo < 0 || daysAgo >= 7) {
      const msg = daysAgo < 0
        ? 'Back up your data. You\'ve never backed up.'
        : `Back up your data. Last backup was ${daysAgo} days ago.`
      // Small delay so it doesn't flash immediately
      setTimeout(() => {
        addToast(msg, {
          duration: 10000,
          action: {
            label: 'Back up now',
            onClick: () => {
              triggerBackupDownload()
              addToast('Backup exported')
            },
          },
        })
      }, 2000)
    }
  }, [settings, addToast])

  // Prefill from marketing page trial - runs once on first mount after settings load
  useEffect(() => {
    if (prefillHandled.current || !settings) return
    const params = new URLSearchParams(window.location.search)
    const prefill = params.get('prefill')
    if (!prefill) return
    prefillHandled.current = true

    const entries = prefill
      .split(',')
      .map(e => {
        const [act, cat, hrs] = decodeURIComponent(e).split('|')
        return {
          act: act?.trim() ?? '',
          cat: cat?.trim() ?? '',
          hrs: parseFloat(hrs) || 0,
        }
      })
      .filter(e => e.act && e.hrs > 0)

    if (entries.length === 0) {
      window.history.replaceState({}, '', window.location.pathname)
      return
    }

    const today = new Date()
    const year = today.getFullYear()
    const month = today.getMonth()
    const day = today.getDate()
    if (!isValidYear(year)) {
      window.history.replaceState({}, '', window.location.pathname)
      return
    }

    entries.forEach(entry => {
      const act =
        settings.activities.find(
          a => a.label.toLowerCase() === entry.cat.toLowerCase(),
        ) ?? settings.activities[0]
      if (!act) return

      // Read for each entry, so a second entry for the same activity adds to the first
      const existing = readYear(localStorage, settings.year, year)[month]?.[day] ?? {
        timeBlocks: [],
        breakMinutes: 0,
        activityHours: {},
      }
      setDay(year, month, day, {
        ...existing,
        activityHours: {
          ...existing.activityHours,
          [act.id]: (existing.activityHours?.[act.id] ?? 0) + entry.hrs,
        },
      })
    })

    addToast('We pre-filled today with your trial entries.')
    window.history.replaceState({}, '', window.location.pathname)
  }, [settings, setDay, addToast])

  const closeWhatsNew = () => {
    localStorage.setItem(SEEN_VERSION_KEY, __APP_VERSION__)
    setWhatsNew(null)
  }

  const handleOnboardingComplete = (newSettings: Settings, favouriteIds: string[]) => {
    // Leftovers of a reset done in an old tab must not show under the new base year
    clearAll(localStorage)
    setSettings(newSettings)
    const currentMonth = new Date().getMonth()
    setMonthFavourites(currentMonth, favouriteIds)
    countOnboarding(getTracker())
    localStorage.setItem(SEEN_VERSION_KEY, __APP_VERSION__)
    setWhatsNew(null)
  }

  const handleExportExcel = async (year: number) => {
    if (!settings) return
    const { exportExcel } = await loadExportExcel()
    exportExcel(settings, getYear(year), favourites, year)
    handleToast('Excel exported')
  }

  const handleExportPDF = async (month: number, year: number) => {
    if (!settings) return
    const { exportPDF } = await loadExportPDF()
    exportPDF(settings, getYear(year), favourites, month, year)
    handleToast('PDF exported')
  }

  if (!settings) {
    return <OnboardingWizard onComplete={handleOnboardingComplete} />
  }

  return (
    <>
      <InstallBanner />
      <MainView
        settings={settings}
        getYear={getYear}
        years={getYears()}
        favourites={favourites}
        onDayChange={handleDayChange}
        onUpdateSettings={updateSettings}
        onSetSettings={setSettings}
        onSetMonthFavourites={setMonthFavourites}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
        onToast={handleToast}
        onShowWhatsNew={() => setWhatsNew(RELEASE_NOTES)}
      />
      {whatsNew && <WhatsNew notes={whatsNew} onClose={closeWhatsNew} />}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}

export default App
