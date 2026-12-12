import { formatAccounting, formatMoney, formatPct } from '../lib/format'
import type { ProFormaYear } from '../lib/types'

type Props = {
  years: ProFormaYear[]
  holdYears: number
}

type Row = {
  label: string
  emphasize?: boolean
  render: (year: ProFormaYear) => string
  testId?: (year: ProFormaYear) => string
}

const ROWS: Row[] = [
  { label: 'Average rent / unit', render: (year) => formatMoney(year.avgRentPerUnit) },
  { label: 'Gross potential rent', render: (year) => formatMoney(year.grossPotentialRent) },
  { label: 'Vacancy loss', render: (year) => formatAccounting(-year.vacancyLoss) },
  { label: 'Effective gross income', render: (year) => formatMoney(year.effectiveGrossIncome) },
  { label: 'Other income', render: (year) => formatMoney(year.otherIncome) },
  { label: 'Total income', render: (year) => formatMoney(year.totalIncome) },
  { label: 'Estimated expenses', render: (year) => formatAccounting(-year.expenses) },
  {
    label: 'Net operating income',
    emphasize: true,
    render: (year) => formatMoney(year.noi),
    testId: (year) => `proforma-noi-${year.year}`,
  },
  { label: 'Annual debt service', render: (year) => formatAccounting(-year.debtService) },
  {
    label: 'Property cash flow',
    emphasize: true,
    render: (year) => formatAccounting(year.cashFlow),
  },
  {
    label: 'Cash-on-cash return',
    render: (year) => formatPct(year.cashOnCash),
  },
]

export function ProFormaTable({ years, holdYears }: Props) {
  return (
    <section className="rounded-2xl border border-line bg-card shadow-[0_1px_2px_rgba(48,36,12,0.04)]">
      <div className="px-4 pt-4 sm:px-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          {holdYears}-year pro forma
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Year 0 is the in-place run rate at closing and repeats the first year’s debt service. Interest-only years are
          marked IO. Principal and interest starts after that.
        </p>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="border-y border-line bg-[#faf7f1] text-left">
              <th className="sticky left-0 z-10 bg-[#faf7f1] px-4 py-3 font-semibold sm:px-5">Line item</th>
              {years.map((year) => (
                <th key={year.year} className="px-3 py-3 text-right font-semibold tabular-nums">
                  <span className="block">{year.year === 0 ? 'Year 0' : `Year ${year.year}`}</span>
                  <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wide text-muted">
                    {year.year === 0 ? 'Takeover' : year.debtKind === 'io' ? 'IO' : 'P&I'}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className={row.emphasize ? 'bg-[#fbf8f1]' : 'border-t border-line/80'}>
                <th
                  className={`sticky left-0 z-10 px-4 py-2.5 text-left font-medium sm:px-5 ${
                    row.emphasize ? 'bg-[#fbf8f1]' : 'bg-card'
                  }`}
                >
                  {row.label}
                </th>
                {years.map((year) => (
                  <td
                    key={year.year}
                    data-testid={row.testId?.(year)}
                    className={`px-3 py-2.5 text-right tabular-nums ${row.emphasize ? 'font-semibold' : ''}`}
                  >
                    {row.render(year)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
