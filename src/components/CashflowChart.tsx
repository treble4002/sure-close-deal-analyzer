import { useEffect, useRef, useState } from 'react'
import { formatCompact, formatMoney } from '../lib/format'
import type { ProFormaYear } from '../lib/types'

type Props = {
  years: ProFormaYear[]
  selected: number
  onSelect: (year: number) => void
}

const SERIES = [
  { key: 'noi' as const, label: 'NOI', color: '#0d7a4f' },
  { key: 'debtService' as const, label: 'Annual debt service', color: '#3f3a34' },
  { key: 'cashFlow' as const, label: 'Property cash flow', color: '#c47d09' },
]

export function CashflowChart({ years, selected, onSelect }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const measure = () => setWidth(Math.max(320, Math.round(element.clientWidth)))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const height = 260
  const pad = { left: 52, right: 12, top: 16, bottom: 32 }
  const values = years.flatMap((year) => [year.noi, year.debtService, year.cashFlow])
  const minValue = Math.min(0, ...values)
  const maxValue = Math.max(...values, 1) * 1.08
  const innerWidth = Math.max(10, width - pad.left - pad.right)
  const innerHeight = height - pad.top - pad.bottom
  const xAt = (index: number) =>
    years.length <= 1 ? pad.left + innerWidth / 2 : pad.left + (index / (years.length - 1)) * innerWidth
  const yAt = (value: number) => pad.top + ((maxValue - value) / (maxValue - minValue)) * innerHeight
  const ticks = axisTicks(minValue, maxValue)
  const active = years.find((year) => year.year === selected) ?? years[years.length - 1]

  function path(key: 'noi' | 'debtService' | 'cashFlow'): string {
    return years
      .map((year, index) => `${index === 0 ? 'M' : 'L'} ${xAt(index).toFixed(1)} ${yAt(year[key]).toFixed(1)}`)
      .join(' ')
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_2px_rgba(48,36,12,0.04)] sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">NOI, debt service, cash flow</h2>
        <div className="flex flex-wrap gap-3 text-xs text-muted">
          {SERIES.map((series) => (
            <span key={series.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: series.color }} />
              {series.label}
            </span>
          ))}
        </div>
      </div>

      <div ref={frame} className="mt-3 w-full" data-testid="cashflow-chart">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full"
          role="img"
          aria-label="Line chart of NOI, annual debt service, and property cash flow from takeover through the hold."
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={yAt(tick)}
                y2={yAt(tick)}
                stroke="#eadfce"
                strokeWidth="1"
              />
              <text x={pad.left - 8} y={yAt(tick) + 4} textAnchor="end" fontSize="11" fill="#6d655b">
                {formatCompact(tick)}
              </text>
            </g>
          ))}
          {years.map((year, index) => (
            <rect
              key={year.year}
              x={xAt(index) - innerWidth / Math.max(years.length, 1) / 2}
              y={pad.top}
              width={innerWidth / Math.max(years.length, 1)}
              height={innerHeight}
              fill={year.year === active.year ? 'rgba(224, 162, 27, 0.14)' : 'transparent'}
              className="cursor-pointer"
              onClick={() => onSelect(year.year)}
            />
          ))}
          {SERIES.map((series) => (
            <path
              key={series.key}
              d={path(series.key)}
              fill="none"
              stroke={series.color}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {years.map((year, index) =>
            SERIES.map((series) => (
              <circle
                key={`${year.year}-${series.key}`}
                cx={xAt(index)}
                cy={yAt(year[series.key])}
                r={year.year === active.year ? 5 : 3.5}
                fill={series.color}
                className="cursor-pointer"
                onClick={() => onSelect(year.year)}
              />
            )),
          )}
          {years.map((year, index) => (
            <text
              key={`label-${year.year}`}
              x={xAt(index)}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="#6d655b"
            >
              {year.year === 0 ? 'Yr 0' : `Yr ${year.year}`}
            </text>
          ))}
        </svg>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {years.map((year) => (
          <button
            key={year.year}
            type="button"
            aria-pressed={year.year === active.year}
            onClick={() => onSelect(year.year)}
            className={`min-h-10 rounded-lg text-xs font-semibold ${
              year.year === active.year ? 'bg-ink-soft text-white' : 'bg-paper text-ink'
            }`}
          >
            {year.year === 0 ? 'Year 0' : `Year ${year.year}`}
          </button>
        ))}
      </div>

      <dl className="mt-3 grid gap-2 sm:grid-cols-3">
        <Readout label="NOI" value={formatMoney(active.noi)} />
        <Readout label="Annual debt service" value={formatMoney(active.debtService)} />
        <Readout label="Property cash flow" value={formatMoney(active.cashFlow)} />
      </dl>
    </section>
  )
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function axisTicks(min: number, max: number): number[] {
  const step = niceStep((max - min) / 4)
  if (!Number.isFinite(step) || step <= 0) return [0]
  const start = Math.ceil(min / step) * step
  const count = Math.max(1, Math.round((max - start) / step))
  const ticks: number[] = []
  for (let index = 0; index <= count && ticks.length < 8; index++) {
    ticks.push(Math.round((start + index * step) * 100) / 100)
  }
  return ticks
}

function niceStep(rough: number): number {
  if (!Number.isFinite(rough) || rough <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const fraction = rough / power
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return nice * power
}
