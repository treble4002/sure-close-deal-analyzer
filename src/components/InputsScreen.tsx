import { useState } from 'react'
import { applyRentMode, applyUnits, canUsePerUnit, resolveRents } from '../lib/deal'
import { formatMoney } from '../lib/format'
import { PRESETS, type PresetId } from '../lib/presets'
import type { DealInputs, RentMode } from '../lib/types'
import { NumberField } from './Fields'

const UNIT_SHORTCUTS = [1, 2, 3, 4, 10]

type Props = {
  deal: DealInputs
  presetId: PresetId | null
  onChange: (deal: DealInputs) => void
  onPreset: (id: PresetId) => void
  onReview: () => void
}

export function InputsScreen({ deal, presetId, onChange, onPreset, onReview }: Props) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const rents = resolveRents(deal)
  const perUnitOk = canUsePerUnit(deal.units)

  function patch(partial: Partial<DealInputs>) {
    onChange({ ...deal, ...partial })
  }

  function setMode(mode: RentMode) {
    if (mode === deal.rentMode) return
    onChange(applyRentMode(deal, mode))
  }

  return (
    <div className="space-y-4">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {PRESETS.map((preset) => {
          const selected = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`preset-${preset.id}`}
              aria-pressed={selected}
              onClick={() => onPreset(preset.id)}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold ${
                selected
                  ? 'border-gold-deep bg-[#fff4d8] text-ink'
                  : 'border-line bg-card text-ink'
              }`}
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <section className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_2px_rgba(48,36,12,0.04)] sm:p-5">
        <h2 className="text-base font-semibold">Property</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Asking price"
            prefix="$"
            value={deal.askingPrice}
            min={0}
            testId="asking-price"
            onChange={(value) => patch({ askingPrice: value ?? 0 })}
          />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Property name / address</span>
            <input
              value={deal.name}
              placeholder="Optional — Magnolia Court, Auburn"
              aria-label="Property name or address"
              autoComplete="off"
              onChange={(event) => patch({ name: event.target.value })}
              className="min-h-12 w-full rounded-xl border border-line bg-white px-3 text-base outline-none focus:border-gold-deep"
            />
          </label>
        </div>

        <div className="mt-5">
          <span className="mb-2 block text-sm font-medium">Number of units</span>
          <div className="flex flex-wrap items-center gap-2">
            {UNIT_SHORTCUTS.map((count) => {
              const selected = deal.units === count
              return (
                <button
                  key={count}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    if (deal.units !== count) onChange(applyUnits(deal, count))
                  }}
                  className={`min-h-11 min-w-11 rounded-full border px-3 text-sm font-semibold tabular-nums ${
                    selected ? 'border-ink-soft bg-ink-soft text-white' : 'border-line bg-white text-ink'
                  }`}
                >
                  {count}
                </button>
              )
            })}
            <div className="w-28">
              <NumberField
                label="Units"
                dense
                integer
                min={1}
                max={500}
                value={deal.units}
                ariaLabel="Number of units"
                testId="unit-count"
                onChange={(value) => onChange(applyUnits(deal, value ?? deal.units))}
              />
            </div>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Any count from 1 to 500. The whole deal runs off this number.</p>
        </div>

        <div className="mt-4 max-w-xs">
          <NumberField
            label="Year built"
            integer
            min={1800}
            max={2100}
            emptyValue={null}
            value={deal.yearBuilt}
            placeholder="e.g. 1985"
            hint="Optional. Not used in the math."
            onChange={(value) => patch({ yearBuilt: value })}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_2px_rgba(48,36,12,0.04)] sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-base font-semibold">Rent</h2>
          <div className="grid grid-cols-2 rounded-full bg-paper p-1" role="group" aria-label="Rent entry mode">
            <button
              type="button"
              aria-pressed={deal.rentMode === 'average'}
              onClick={() => setMode('average')}
              className={`min-h-10 rounded-full px-3 text-sm font-semibold ${
                deal.rentMode === 'average' ? 'bg-white text-ink shadow-sm' : 'text-muted'
              }`}
            >
              Average / unit
            </button>
            <button
              type="button"
              aria-pressed={deal.rentMode === 'perUnit'}
              aria-disabled={!perUnitOk}
              disabled={!perUnitOk}
              onClick={() => setMode('perUnit')}
              className={`min-h-10 rounded-full px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                deal.rentMode === 'perUnit' ? 'bg-white text-ink shadow-sm' : 'text-muted'
              }`}
            >
              Per-unit rents
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted">
          {perUnitOk
            ? 'Average is the fast path. Per-unit is for a 2–12 unit deal where each door has its own rent.'
            : 'Per-unit entry is for 2–12 unit deals. This count uses one average rent.'}
        </p>

        {deal.rentMode === 'perUnit' && perUnitOk ? (
          <div className="mt-4">
            <div className="grid grid-cols-[3rem_1fr_1fr] gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">
              <span />
              <span>In-place</span>
              <span>Post-reno</span>
            </div>
            <div className="mt-2 max-h-80 space-y-2 overflow-y-auto pr-1">
              {deal.unitRents.slice(0, deal.units).map((row, index) => (
                <div key={index} className="grid grid-cols-[3rem_1fr_1fr] items-center gap-2">
                  <span className="text-sm text-muted">#{index + 1}</span>
                  <NumberField
                    dense
                    label={`Unit ${index + 1} in-place rent`}
                    prefix="$"
                    min={0}
                    value={row.inPlace}
                    onChange={(value) => {
                      const unitRents = deal.unitRents.map((unit, unitIndex) =>
                        unitIndex === index ? { ...unit, inPlace: value ?? 0 } : unit,
                      )
                      patch({ unitRents })
                    }}
                  />
                  <NumberField
                    dense
                    label={`Unit ${index + 1} post-reno rent`}
                    prefix="$"
                    min={0}
                    value={row.market}
                    onChange={(value) => {
                      const unitRents = deal.unitRents.map((unit, unitIndex) =>
                        unitIndex === index ? { ...unit, market: value ?? 0 } : unit,
                      )
                      patch({ unitRents })
                    }}
                  />
                </div>
              ))}
            </div>
            <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm leading-6 text-ink">
              Total monthly rent {formatMoney(rents.inPlacePerUnit * deal.units)} in-place ·{' '}
              {formatMoney(rents.marketPerUnit * deal.units)} post-reno. Blended average{' '}
              {formatMoney(rents.inPlacePerUnit)} and {formatMoney(rents.marketPerUnit)} per unit.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField
              label="In-place rent ($/unit/mo)"
              prefix="$"
              min={0}
              value={deal.avgInPlaceRent}
              testId="in-place-rent"
              onChange={(value) => patch({ avgInPlaceRent: value ?? 0 })}
            />
            <NumberField
              label="Post-reno market rent ($/unit/mo)"
              prefix="$"
              min={0}
              value={deal.avgMarketRent}
              testId="market-rent"
              onChange={(value) => patch({ avgMarketRent: value ?? 0 })}
            />
          </div>
        )}

        <div className="mt-4 max-w-xs">
          <NumberField
            label="In-place occupancy"
            suffix="%"
            min={0}
            max={100}
            value={deal.occupancyPct}
            testId="occupancy"
            hint="Vacancy is the rest. It stays at this rate in every year."
            onChange={(value) => patch({ occupancyPct: value ?? 0 })}
          />
        </div>
        <p className="mt-3 text-xs leading-5 text-muted">
          Year 0 and Year 1 use in-place rent. Post-reno market rent starts in Year 2, then grows each year after that.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-card shadow-[0_1px_2px_rgba(48,36,12,0.04)]">
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((open) => !open)}
          className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
        >
          <span>
            <span className="block text-base font-semibold">Advanced assumptions</span>
            <span className="mt-0.5 block text-sm text-muted">Market defaults are already filled in.</span>
          </span>
          <span className="text-sm font-semibold text-gold-deep">{advancedOpen ? 'Hide' : 'Show'}</span>
        </button>
        {advancedOpen ? (
          <div className="border-t border-line px-4 py-4 sm:px-5">
            <p className="text-sm leading-6 text-muted">
              Expenses are this percent of effective gross income. Debt service in the pro forma is interest-only for the
              IO period, then a full amortizing payment. Going-in DSCR always uses that amortizing payment. The sale price
              is exit-year NOI divided by the exit cap.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <NumberField label="Leverage (LTV)" suffix="%" min={0} max={100} value={deal.ltvPct} onChange={(value) => patch({ ltvPct: value ?? 0 })} />
              <NumberField label="Interest rate" suffix="%" min={0} max={30} value={deal.interestRatePct} onChange={(value) => patch({ interestRatePct: value ?? 0 })} />
              <NumberField label="Amortization" suffix="yrs" integer min={1} max={40} value={deal.amortYears} onChange={(value) => patch({ amortYears: value ?? 30 })} />
              <NumberField label="Interest-only period" suffix="yrs" integer min={0} max={30} value={deal.ioYears} onChange={(value) => patch({ ioYears: value ?? 0 })} />
              <NumberField label="Operating expenses" suffix="% of EGI" min={0} max={100} value={deal.expenseRatioPct} onChange={(value) => patch({ expenseRatioPct: value ?? 0 })} />
              <NumberField
                label="Rent growth after Year 2"
                suffix="%"
                min={-20}
                max={30}
                value={deal.rentGrowthPct}
                hint="Starts in Year 3."
                onChange={(value) => patch({ rentGrowthPct: value ?? 0 })}
              />
              <NumberField label="Other income ($/unit/mo)" prefix="$" min={0} value={deal.otherIncomePerUnit} onChange={(value) => patch({ otherIncomePerUnit: value ?? 0 })} />
              <NumberField label="Closing and rehab" prefix="$" min={0} value={deal.closingAndRehab} onChange={(value) => patch({ closingAndRehab: value ?? 0 })} />
              <NumberField label="Hold period" suffix="yrs" integer min={1} max={30} value={deal.holdYears} onChange={(value) => patch({ holdYears: value ?? 5 })} />
              <NumberField label="Exit cap rate" suffix="%" min={0.1} max={30} value={deal.exitCapPct} onChange={(value) => patch({ exitCapPct: value ?? 7 })} />
              <NumberField label="Selling costs" suffix="%" min={0} max={30} value={deal.sellingCostsPct} onChange={(value) => patch({ sellingCostsPct: value ?? 0 })} />
            </div>
          </div>
        ) : null}
      </section>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          {deal.units} {deal.units === 1 ? 'unit' : 'units'} · asking {formatMoney(deal.askingPrice)} · in-place{' '}
          {formatMoney(rents.inPlacePerUnit)} / unit
        </p>
        <button
          type="button"
          data-testid="review-deal"
          onClick={onReview}
          className="min-h-12 w-full rounded-full bg-ink-soft px-6 text-base font-semibold text-white sm:w-auto"
        >
          Review Deal →
        </button>
      </div>
    </div>
  )
}
