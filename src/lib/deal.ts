import type { DealInputs, RentMode, UnitRent } from './types'

export const PER_UNIT_MIN = 2
export const PER_UNIT_MAX = 12

export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

export function clampInt(n: number, min: number, max: number): number {
  return Math.round(clamp(n, min, max))
}

export function canUsePerUnit(units: number): boolean {
  return units >= PER_UNIT_MIN && units <= PER_UNIT_MAX
}

export function normalizeUnitRents(
  rows: UnitRent[] | undefined,
  units: number,
  inPlace: number,
  market: number,
): UnitRent[] {
  const count = clampInt(units, 0, PER_UNIT_MAX)
  const next: UnitRent[] = []
  for (let i = 0; i < count; i++) {
    const row = rows?.[i]
    next.push({
      inPlace: Math.max(0, row ? row.inPlace || 0 : inPlace || 0),
      market: Math.max(0, row ? row.market || 0 : market || 0),
    })
  }
  return next
}

export function resolveRents(deal: DealInputs): { inPlacePerUnit: number; marketPerUnit: number } {
  const units = clampInt(deal.units, 1, 500)
  if (deal.rentMode === 'perUnit' && canUsePerUnit(units)) {
    const rows = normalizeUnitRents(deal.unitRents, units, deal.avgInPlaceRent, deal.avgMarketRent)
    const inPlacePerUnit = rows.reduce((sum, row) => sum + row.inPlace, 0) / units
    const marketPerUnit = rows.reduce((sum, row) => sum + row.market, 0) / units
    return { inPlacePerUnit, marketPerUnit }
  }
  return {
    inPlacePerUnit: Math.max(0, deal.avgInPlaceRent || 0),
    marketPerUnit: Math.max(0, deal.avgMarketRent || 0),
  }
}

export function sanitizeDeal(input: DealInputs): DealInputs {
  const units = clampInt(input.units, 1, 500)
  const rentMode: RentMode =
    input.rentMode === 'perUnit' && canUsePerUnit(units) ? 'perUnit' : 'average'
  const year = input.yearBuilt
  const yearBuilt =
    typeof year === 'number' && Number.isFinite(year) && year >= 1800 && year <= 2100
      ? Math.round(year)
      : null
  return {
    name: (input.name || '').slice(0, 120),
    askingPrice: Math.max(0, input.askingPrice || 0),
    units,
    yearBuilt,
    occupancyPct: clamp(input.occupancyPct, 0, 100),
    rentMode,
    avgInPlaceRent: Math.max(0, input.avgInPlaceRent || 0),
    avgMarketRent: Math.max(0, input.avgMarketRent || 0),
    unitRents: normalizeUnitRents(input.unitRents, Math.min(units, PER_UNIT_MAX), input.avgInPlaceRent, input.avgMarketRent),
    ltvPct: clamp(input.ltvPct, 0, 100),
    interestRatePct: clamp(input.interestRatePct, 0, 30),
    amortYears: clampInt(input.amortYears, 1, 40),
    ioYears: clampInt(input.ioYears, 0, 30),
    expenseRatioPct: clamp(input.expenseRatioPct, 0, 100),
    rentGrowthPct: clamp(input.rentGrowthPct, -20, 30),
    otherIncomePerUnit: Math.max(0, input.otherIncomePerUnit || 0),
    closingAndRehab: Math.max(0, input.closingAndRehab || 0),
    holdYears: clampInt(input.holdYears, 1, 30),
    exitCapPct: clamp(input.exitCapPct, 0.1, 30),
    sellingCostsPct: clamp(input.sellingCostsPct, 0, 30),
    offerPrice: Math.max(0, input.offerPrice || 0),
  }
}

export function applyUnits(deal: DealInputs, units: number): DealInputs {
  const nextUnits = clampInt(units, 1, 500)
  const unitRents = normalizeUnitRents(
    deal.unitRents,
    Math.min(nextUnits, PER_UNIT_MAX),
    deal.avgInPlaceRent,
    deal.avgMarketRent,
  )
  const rentMode: RentMode =
    deal.rentMode === 'perUnit' && canUsePerUnit(nextUnits) ? 'perUnit' : 'average'
  return sanitizeDeal({ ...deal, units: nextUnits, unitRents, rentMode })
}

export function applyRentMode(deal: DealInputs, mode: RentMode): DealInputs {
  if (mode === 'perUnit') {
    if (!canUsePerUnit(deal.units)) return deal
    const seeded = normalizeUnitRents(
      deal.unitRents,
      deal.units,
      deal.avgInPlaceRent,
      deal.avgMarketRent,
    ).map((row) => ({
      inPlace: row.inPlace || deal.avgInPlaceRent,
      market: row.market || deal.avgMarketRent,
    }))
    return sanitizeDeal({ ...deal, rentMode: 'perUnit', unitRents: seeded })
  }
  const blended = resolveRents({ ...deal, rentMode: 'perUnit' })
  return sanitizeDeal({
    ...deal,
    rentMode: 'average',
    avgInPlaceRent: roundRent(blended.inPlacePerUnit),
    avgMarketRent: roundRent(blended.marketPerUnit),
  })
}

function roundRent(n: number): number {
  return Math.round(n * 100) / 100
}

export function offerRange(
  asking: number,
  offer: number,
  onePercentPrice: number,
): { min: number; max: number } {
  const safeOffer = Math.max(0, offer || 0)
  const anchor = Math.max(0, onePercentPrice || 0)
  if (asking <= 0) {
    return { min: 0, max: Math.max(100_000, Math.round(safeOffer), Math.round(anchor)) }
  }
  let min = asking * 0.5
  let max = asking * 1.15
  min = Math.min(min, safeOffer, anchor > 0 ? anchor : min)
  max = Math.max(max, safeOffer, anchor > 0 ? anchor : max)
  const roundedMin = Math.max(0, Math.round(min))
  let roundedMax = Math.round(max)
  if (roundedMax <= roundedMin) roundedMax = roundedMin + 1000
  return { min: roundedMin, max: roundedMax }
}

export type QuickOffer = { id: string; label: string; price: number }

export function quickOffers(asking: number, onePercentPrice: number): QuickOffer[] {
  return [
    { id: 'minus-20', label: '-20%', price: Math.round(asking * 0.8) },
    { id: 'minus-15', label: '-15%', price: Math.round(asking * 0.85) },
    { id: 'minus-10', label: '-10%', price: Math.round(asking * 0.9) },
    { id: 'asking', label: 'Asking', price: Math.round(asking) },
    { id: 'one-percent', label: '1% rule', price: Math.round(onePercentPrice) },
  ]
}
