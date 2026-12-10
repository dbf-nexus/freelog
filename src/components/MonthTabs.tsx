import { getMonthName } from '../utils/dateUtils'

interface Props {
  activeMonth: number
  onSelect: (month: number) => void
  year: number
  minYear: number
  maxYear: number
  onYearChange: (year: number) => void
}

export default function MonthTabs({ activeMonth, onSelect, year, minYear, maxYear, onYearChange }: Props) {
  const currentMonth = new Date().getMonth()
  const currentYear = new Date().getFullYear()

  const yearBtn =
    'px-2 py-3 text-sm font-medium transition-colors text-labels hover:text-gold-solid disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-labels'

  return (
    <div className="border-b border-surface-elevated flex items-stretch">
      <div className="flex items-center shrink-0 pl-2 pr-1 border-r border-surface-elevated">
        <button
          type="button"
          aria-label="Previous year"
          disabled={year <= minYear}
          onClick={() => onYearChange(year - 1)}
          className={yearBtn}
        >
          ‹
        </button>
        <span className="px-1 text-sm font-medium text-gold-solid tabular-nums">{year}</span>
        <button
          type="button"
          aria-label="Next year"
          disabled={year >= maxYear}
          onClick={() => onYearChange(year + 1)}
          className={yearBtn}
        >
          ›
        </button>
      </div>
      <div className="flex-1 min-w-0 overflow-x-auto scrollbar-hide">
        <div className="flex min-w-max px-4">
          {Array.from({ length: 12 }, (_, i) => {
            const isActive = i === activeMonth
            const isCurrent = i === currentMonth && year === currentYear
            return (
              <button
                key={i}
                onClick={() => onSelect(i)}
                aria-current={isCurrent ? 'date' : undefined}
                className={`relative px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'text-gold-solid'
                    : isCurrent
                      ? 'text-white hover:text-gold-highlight'
                      : 'text-labels hover:text-body-text'
                }`}
              >
                {getMonthName(i).slice(0, 3)}
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-gold-solid rounded-full" />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
