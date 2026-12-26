import { useState } from 'react'
import { yearRange, clampYear } from '../utils/yearStore'
import type { Settings, MonthData, MonthFavourites, DayEntry } from '../types'
import Header from './Header'
import MonthTabs from './MonthTabs'
import SummaryCards from './SummaryCards'
import ClockBar from './ClockBar'
import TimesheetTable from './TimesheetTable'
import Legend from './Legend'
import SettingsPanel from './SettingsPanel'

interface Props {
  settings: Settings
  getYear: (year: number) => MonthData
  years: number[]
  favourites: MonthFavourites
  onDayChange: (year: number, month: number, day: number, entry: DayEntry) => void
  onUpdateSettings: (partial: Partial<Settings>) => void
  onSetSettings: (settings: Settings) => void
  onSetMonthFavourites: (month: number, ids: string[]) => void
  onExportExcel: (year: number) => void
  onExportPDF: (month: number, year: number) => void
  onToast: (message: string) => void
  onShowWhatsNew: () => void
}

export default function MainView({
  settings,
  getYear,
  years,
  favourites,
  onDayChange,
  onUpdateSettings,
  onSetSettings,
  onSetMonthFavourites,
  onExportExcel,
  onExportPDF,
  onToast,
  onShowWhatsNew,
}: Props) {
  const range = yearRange(years, new Date())
  const [selectedYear, setSelectedYear] = useState(() => clampYear(new Date().getFullYear(), range))
  const activeYear = clampYear(selectedYear, range)
  const [activeMonth, setActiveMonth] = useState(new Date().getMonth())
  const yearData = getYear(activeYear)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const monthFavIds = favourites[activeMonth] ?? []
  const favouriteActivities = settings.activities.filter(a => monthFavIds.includes(a.id))

  return (
    <div className="min-h-dvh flex flex-col">
      <Header
        name={settings.name}
        company={settings.company}
        onSettingsOpen={() => setSettingsOpen(true)}
        onExportExcel={() => onExportExcel(activeYear)}
        onExportPDF={() => onExportPDF(activeMonth, activeYear)}
      />
      <MonthTabs
        activeMonth={activeMonth}
        onSelect={setActiveMonth}
        year={activeYear}
        minYear={range.min}
        maxYear={range.max}
        onYearChange={setSelectedYear}
      />

      <div className="flex-1">
        <SummaryCards year={activeYear} month={activeMonth} settings={settings} data={yearData} getYear={getYear} />
        <ClockBar settings={settings} year={activeYear} month={activeMonth} getYear={getYear} onDayChange={onDayChange} />
        <TimesheetTable
          year={activeYear}
          month={activeMonth}
          settings={settings}
          data={yearData}
          favouriteActivities={favouriteActivities}
          onDayChange={(month, day, entry) => onDayChange(activeYear, month, day, entry)}
        />
        <Legend />
      </div>

      <footer className="px-6 py-4 text-center text-labels text-xs border-t border-surface-elevated">
        Freelog v{__APP_VERSION__}
        {' · '}
        <button
          type="button"
          onClick={onShowWhatsNew}
          className="text-gold-solid hover:text-gold-highlight transition-colors"
        >
          What's new
        </button>
        {' · '}
        <a
          href="mailto:info@dbf-nexus.com?subject=Freelog%20feature%20request"
          className="text-gold-solid hover:text-gold-highlight transition-colors"
        >
          Request a feature
        </a>
        {' · '}
        Developed by{' '}
        <a
          href="https://dbf-nexus.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold-solid hover:text-gold-highlight transition-colors"
        >
          DBF Nexus
        </a>
      </footer>

      {settingsOpen && (
        <SettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          favourites={favourites}
          onUpdateSettings={onUpdateSettings}
          onSetSettings={onSetSettings}
          onSetMonthFavourites={onSetMonthFavourites}
          onToast={onToast}
        />
      )}
    </div>
  )
}
