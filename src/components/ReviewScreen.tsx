import { useState, type ReactNode } from 'react'
import { offerRange, quickOffers } from '../lib/deal'
import { COC_TARGET, DSCR_TARGET } from '../lib/finance'
import {
  formatBps,
  formatDelta,
  formatMoney,
  formatMultiple,
  formatPct,
  formatSignedPct,
} from '../lib/format'
import type { Analysis, DealInputs, LeveragePosition, VerdictTone } from '../lib/types'
import { CashflowChart } from './CashflowChart'
import { ProFormaTable } from './ProFormaTable'

type Props = {
  deal: DealInputs
  analysis: Analysis
  onOffer: (price: number) => void
  onEdit: () => void
}

const TONE_CLASS: Record<VerdictTone, string> = {
  works: 'border-emerald-200 bg-emerald-50',
  close: 'border-amber-200 bg-amber-50',
  misses: 'border-rose-200 bg-rose-50',
  empty: 'border-line bg-card',
}

export function ReviewScreen({ deal, analysis, onOffer, onEdit }: Props) {
  const [selectedYear, setSelectedYear] = useState(analysis.holdYears)
  const activeYear = analysis.years.some((year) => year.year === selectedYear)
    ? selectedYear
    : analysis.holdYears
  const range = offerRange(deal.askingPrice, analysis.offerPrice, analysis.maxOfferInPlace)
  const span = Math.max(1, range.max - range.min)
  const pct = `${((analysis.offerPrice - range.min) / span) * 100}%`
  const offers = quickOffers(deal.askingPrice, analysis.maxOfferInPlace)
  const deltaClass =
    analysis.priceVsAsking === null
      ? 'text-muted'
      : analysis.priceVsAsking < -0.0005
        ? 'text-emerald-700'
        : analysis.priceVsAsking > 0.0005
          ? 'text-rose-700'
          : 'text-ink'

  return (
    <div className="space-y-4 pb-10 tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          data-testid="edit-inputs"
          onClick={onEdit}
          className="min-h-11 rounded-full px-1 text-sm font-semibold text-gold-deep"
        >
          ← Edit Inputs
        </button>
        <p className="text-sm text-muted">
          {analysis.units} {analysis.units === 1 ? 'unit' : 'units'}
          {deal.yearBuilt ? ` · built ${deal.yearBuilt}` : ''} · asking {formatMoney(deal.askingPrice)}
        </p>
      </div>

      <section className="rounded-3xl border border-line bg-card px-5 py-6 shadow-[0_10px_30px_rgba(48,36,12,0.05)] sm:px-8">
        <div className="flex items-end justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-deep">Offer price</p>
          <p className="text-xs text-muted">
            {formatMoney(range.min)} – {formatMoney(range.max)}
          </p>
        </div>
        <p
          data-testid="offer-price"
          className="mt-2 text-[2.75rem] leading-none font-semibold tracking-tight text-ink sm:text-6xl"
        >
          {formatMoney(analysis.offerPrice)}
        </p>
        <p className="mt-3 text-base">
          <span className={deltaClass}>{formatDelta(analysis.priceVsAsking)}</span>
          <span className="text-muted"> · </span>
          <span>{formatMoney(analysis.pricePerUnit)} / unit</span>
        </p>
        <label className="mt-4 block">
          <span className="sr-only">Offer price slider</span>
          <input
            data-testid="offer-slider"
            className="range"
            type="range"
            min={range.min}
            max={range.max}
            step={100}
            value={Math.min(range.max, Math.max(range.min, analysis.offerPrice))}
            style={{ ['--pct' as string]: pct }}
            aria-valuemin={range.min}
            aria-valuemax={range.max}
            aria-valuenow={analysis.offerPrice}
            aria-valuetext={`${formatMoney(analysis.offerPrice)}, ${formatDelta(analysis.priceVsAsking)}, ${formatMoney(analysis.pricePerUnit)} per unit`}
            onChange={(event) => onOffer(Number(event.target.value))}
          />
        </label>
        <div className="mt-1 flex flex-wrap gap-2">
          {offers.map((offer) => {
            const disabled = !Number.isFinite(offer.price) || offer.price <= 0
            const active = !disabled && Math.abs(offer.price - analysis.offerPrice) < 50
            return (
              <button
                key={offer.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => onOffer(offer.price)}
                className={`min-h-11 rounded-full border px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                  active ? 'border-gold-deep bg-[#fff4d8] text-ink' : 'border-line bg-white text-ink'
                }`}
              >
                {offer.label}
              </button>
            )
          })}
        </div>
      </section>

      <VerdictBanner analysis={analysis} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Deal checklist & key metrics">
          <Metric
            label="Going-in DSCR"
            value={formatMultiple(analysis.goingInDscr)}
            tone={toneForPass(analysis.goingInDscr !== null && analysis.goingInDscr >= DSCR_TARGET)}
            testId="going-in-dscr"
            hint="Full amortizing payment, including during interest-only years."
          />
          <Metric label="Going-in cap rate" value={formatPct(analysis.goingInCapRate)} testId="going-in-cap" />
          <Metric label="Interest rate" value={formatPct(analysis.interestRate)} />
          <Metric
            label="Leverage (LTV)"
            value={`${formatPct(analysis.ltv, ltvDigits(analysis.ltv))} · ${formatMoney(analysis.loanAmount)}`}
          />
          <Metric
            label="Leverage position"
            value={leverageLabel(analysis.leverage)}
            tone={analysis.leverage === 'positive' || analysis.leverage === 'cash' ? 'good' : analysis.leverage === 'negative' ? 'bad' : 'neutral'}
          />
          <Metric
            label="1% rule · in-place"
            value={formatPct(analysis.onePercentInPlace)}
            tone={toneForPass(analysis.onePercentInPlace !== null && analysis.onePercentInPlace >= 0.01)}
            testId="one-percent-in-place"
            hint="Benchmark is 1.00% of the offer."
          />
          <Metric
            label="1% rule · post-reno"
            value={formatPct(analysis.onePercentPostReno)}
            tone={toneForPass(analysis.onePercentPostReno !== null && analysis.onePercentPostReno >= 0.01)}
            testId="one-percent-post"
          />
          <Metric label="Max offer · in-place" value={formatMoney(analysis.maxOfferInPlace)} testId="max-offer-in-place" />
          <Metric label="Max offer · post-reno" value={formatMoney(analysis.maxOfferPostReno)} />
        </Card>

        <Card title="NOI growth">
          <Metric label="Takeover NOI (Yr 0)" value={formatMoney(analysis.goingInNoi)} testId="going-in-noi" />
          <Metric label={`Exit-year NOI (Yr ${analysis.holdYears})`} value={formatMoney(analysis.exitNoi)} />
          <Metric
            label="NOI growth"
            value={formatSignedPct(analysis.noiGrowth)}
            tone={analysis.noiGrowth !== null && analysis.noiGrowth > 0 ? 'good' : 'neutral'}
          />
          <Metric
            label={`Avg cash-on-cash (Yr 1–${analysis.holdYears})`}
            value={formatPct(analysis.avgCashOnCash)}
            tone={toneForPass(analysis.avgCashOnCash !== null && analysis.avgCashOnCash >= COC_TARGET)}
            testId="avg-coc"
          />
          <div className="border-b border-line/80 py-2.5 last:border-0">
            <p className="text-sm text-muted">Takeover cap → exit-year cap</p>
            <p className="mt-1 text-sm font-semibold">
              {formatPct(analysis.goingInCapRate)} → {formatPct(analysis.exitCapOnOffer)}
            </p>
            <p className="mt-1 text-sm font-semibold text-emerald-700">{formatBps(analysis.capSpreadBps)} on the offer</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              These caps are NOI divided by the offer. The sale itself uses your {formatPct(analysis.exitCapRate)} exit cap.
            </p>
          </div>
        </Card>

        <Card title="Owner returns">
          <Metric label="Hold period" value={`${analysis.holdYears} years`} />
          <Metric
            label="Total cash required"
            value={formatMoney(analysis.totalCashRequired)}
            hint={`${formatMoney(analysis.downPayment)} down + ${formatMoney(deal.closingAndRehab)} closing and rehab`}
          />
          <Metric label="Equity multiple" value={formatMultiple(analysis.equityMultiple)} />
          <Metric
            label="Average annual return"
            value={formatPct(analysis.averageAnnualReturn)}
            hint="Simple average of total profit. IRR below is the compounded rate."
          />
          <Metric
            label="Estimated IRR"
            value={formatPct(analysis.irr)}
            tone={analysis.irr !== null && analysis.irr > 0 ? 'good' : 'neutral'}
            testId="irr"
          />
          <Metric label="Projected exit value" value={formatMoney(analysis.exitValue)} />
          <Metric
            label="Net sale proceeds"
            value={formatMoney(analysis.netSaleProceeds)}
            hint={`After ${formatMoney(analysis.sellingCostsAmount)} selling costs and a ${formatMoney(analysis.loanPayoff)} loan payoff (${analysis.amortizingMonths / 12} years of principal).`}
          />
        </Card>
      </div>

      <p className="px-1 text-xs leading-5 text-muted">
        Going-in DSCR uses the {analysis.amortYears}-year amortizing payment even while the loan is interest-only, so the
        IO period does not flatter the ratio. Cash flow in the chart and pro forma is interest-only for the first{' '}
        {analysis.ioYears} loan {analysis.ioYears === 1 ? 'year' : 'years'}, then principal and interest. IRR is a
        Newton-Raphson solve on the equity cash flows, with the sale in the final year.
      </p>

      <CashflowChart years={analysis.years} selected={activeYear} onSelect={setSelectedYear} />
      <ProFormaTable years={analysis.years} holdYears={analysis.holdYears} />
    </div>
  )
}

function VerdictBanner({ analysis }: { analysis: Analysis }) {
  const verdict = analysis.verdict
  return (
    <section className={`rounded-2xl border p-4 sm:p-5 ${TONE_CLASS[verdict.tone]}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Honest verdict</p>
      <h2 data-testid="verdict-title" className="mt-1 text-2xl font-semibold tracking-tight">
        {verdict.title}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink">{verdict.summary}</p>
      {verdict.checks.length > 0 ? (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {verdict.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-2 text-sm leading-5">
              <span
                className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  check.pass ? 'bg-emerald-700 text-white' : 'bg-rose-700 text-white'
                }`}
                aria-hidden="true"
              >
                {check.pass ? '✓' : '!'}
              </span>
              <span>
                <span className="font-semibold">{check.label}. </span>
                <span className="text-ink">{check.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-white/70 px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Max offer for the 1% rule · in-place</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(analysis.maxOfferInPlace)}</p>
        </div>
        <div className="rounded-xl bg-white/70 px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Max offer for the 1% rule · post-reno</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(analysis.maxOfferPostReno)}</p>
        </div>
      </div>
    </section>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_2px_rgba(48,36,12,0.04)] sm:p-5">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{title}</h2>
      <dl className="mt-1">{children}</dl>
    </section>
  )
}

function Metric({
  label,
  value,
  hint,
  tone = 'neutral',
  testId,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'good' | 'bad' | 'neutral'
  testId?: string
}) {
  const color = tone === 'good' ? 'text-emerald-700' : tone === 'bad' ? 'text-rose-700' : 'text-ink'
  return (
    <div className="border-b border-line/80 py-2.5 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-sm text-muted">{label}</dt>
        <dd data-testid={testId} className={`text-right text-sm font-semibold ${color}`}>
          {value}
        </dd>
      </div>
      {hint ? <p className="mt-1 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  )
}

function toneForPass(pass: boolean): 'good' | 'bad' {
  return pass ? 'good' : 'bad'
}

function ltvDigits(ltv: number): number {
  const pct = ltv * 100
  return Math.abs(pct - Math.round(pct)) < 0.05 ? 0 : 2
}

function leverageLabel(value: LeveragePosition | null): string {
  switch (value) {
    case 'positive':
      return 'Positive leverage'
    case 'negative':
      return 'Negative leverage'
    case 'neutral':
      return 'Neutral leverage'
    case 'cash':
      return 'All cash'
    default:
      return '—'
  }
}
