import type { MonthData, Settings } from '../types'
import { calcTimeHours } from '../hooks/useCalculations'
import { countWorkingDaysRemaining } from '../hooks/useCalculations'
import { getDaysInMonth, getMonthName } from '../utils/dateUtils'
import { workingDaysOf } from '../utils/workingDays'
import { parseHourlyRate, earnings, formatUsd } from '../utils/rate'
import { parseFlextime, flextimeOf, formatBalance } from '../utils/flextime'
import { InfoIcon } from './Tooltip'

interface Props {
  year: number
  month: number
  settings: Settings
  data: MonthData
  getYear: (year: number) => MonthData
}

const dayMonth = (d: Date) => `${d.getDate()} ${getMonthName(d.getMonth()).slice(0, 3)}`

export default function SummaryCards({ year, month, settings, data, getYear }: Props) {
  const monthData = data[month] ?? {}
  const daysInMonth = getDaysInMonth(year, month)

  let totalLogged = 0
  for (let d = 1; d <= daysInMonth; d++) {
    if (monthData[d]) {
      totalLogged += calcTimeHours(monthData[d])
    }
  }
  totalLogged = Math.round(totalLogged * 100) / 100

  const remaining = Math.max(0, settings.monthlyTarget - totalLogged)
  const workingDaysLeft = countWorkingDaysRemaining(year, month, workingDaysOf(settings), monthData)
  const avgNeeded = workingDaysLeft > 0 ? remaining / workingDaysLeft : 0
  const avgRounded = Math.round(avgNeeded * 10) / 10

  const rate = parseHourlyRate(settings.hourlyRate)

  const flextime = parseFlextime(settings.flextime)
  let flexCard: { value: string; tone: string; hint: string } | undefined
  if (flextime?.enabled) {
    const view = flextimeOf(flextime, workingDaysOf(settings), getYear, year, month, new Date())
    const [sy, sm, sd] = flextime.startDate.split('-').map(Number)
    const start = `${sd} ${getMonthName(sm - 1).slice(0, 3)} ${sy}`
    const balance = view.kind === 'before' ? 0 : view.balance
    flexCard = {
      value: view.kind === 'before' ? '-' : formatBalance(view.balance),
      tone: balance > 0 ? 'text-emerald' : balance < 0 ? 'text-rose' : 'text-labels',
      hint:
        view.kind === 'counting'
          ? `${formatBalance(view.monthChange)} in ${getMonthName(month).slice(0, 3)}, up to ${dayMonth(view.asOf)}`
          : `counts from ${start}`,
    }
  }

  const cards: {
    label: string
    value: string
    accent: boolean
    warn: boolean
    tooltip?: string
    hint: string
    /** Replaces the colour that accent and warn give */
    tone?: string
  }[] = [
    {
      label: 'Hours logged',
      value: totalLogged.toFixed(1),
      accent: false,
      warn: false,
      hint: 'from your time entries',
    },
    ...(rate !== undefined
      ? [
          {
            label: 'Earnings',
            value: formatUsd(earnings(totalLogged, rate)),
            accent: false,
            warn: false,
            tooltip: `${totalLogged.toFixed(2)} h × ${formatUsd(rate)}`,
            hint: 'hours from your time entries × rate',
          },
        ]
      : []),
    {
      label: 'Hours remaining',
      value: remaining.toFixed(1),
      accent: remaining > 0,
      warn: false,
      hint: 'to reach your goal',
    },
    {
      label: 'Working days left',
      value: String(workingDaysLeft),
      accent: false,
      warn: false,
      hint: 'Working days from today, minus days off',
    },
    {
      label: 'Avg hrs/day needed',
      value: avgRounded.toFixed(1),
      accent: avgRounded > 0 && avgRounded <= 8,
      warn: avgRounded > 8,
      tooltip: 'How many hours per day you need to work to hit your monthly goal',
      hint: 'to finish on time',
    },
    {
      label: 'Monthly target',
      value: settings.monthlyTarget.toFixed(0),
      accent: false,
      warn: false,
      hint: 'set in Settings',
    },
    // Last, so no other card changes its column
    ...(flexCard ? [{ label: 'Flextime', accent: false, warn: false, ...flexCard }] : []),
  ]

  return (
    <div
      className={
        cards.length === 7
          ? 'grid grid-cols-3 gap-3 px-4 py-4 sm:grid-cols-4 lg:grid-cols-7'
          : cards.length === 6
            ? 'grid grid-cols-3 gap-3 px-4 py-4 lg:grid-cols-6'
            : 'grid grid-cols-3 gap-3 px-4 py-4 sm:grid-cols-5'
      }
    >
      {cards.map(c => (
        <div
          key={c.label}
          className="bg-surface rounded-xl px-3 py-3 text-center"
        >
          <p className="text-eyebrows text-[10px] uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
            {c.label}
            {c.tooltip && <InfoIcon text={c.tooltip} position="bottom" />}
          </p>
          <p
            className={`font-display font-bold ${
              c.label === 'Earnings' || c.label === 'Flextime' ? 'text-lg sm:text-2xl wrap-anywhere' : 'text-2xl'
            } ${
              c.tone
                ? c.tone
                : c.warn
                  ? 'text-rose'
                  : c.accent
                    ? 'text-gold-solid'
                    : 'text-labels'
            }`}
          >
            {c.value}
          </p>
          {/* The flextime hint carries the meaning of the card, so it is readable and shows at every width */}
          <p className={c.label === 'Flextime' ? 'mt-1 text-[11px] leading-tight text-body-text' : 'summary-hint'}>
            {c.hint}
          </p>
        </div>
      ))}
    </div>
  )
}
