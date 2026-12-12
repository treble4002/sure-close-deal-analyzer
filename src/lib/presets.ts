import { normalizeUnitRents } from './deal'
import type { DealInputs } from './types'

export const MARKET_ASSUMPTIONS = {
  occupancyPct: 95,
  ltvPct: 70,
  interestRatePct: 6,
  amortYears: 30,
  ioYears: 2,
  expenseRatioPct: 40,
  rentGrowthPct: 3,
  otherIncomePerUnit: 25,
  holdYears: 5,
  exitCapPct: 7,
  sellingCostsPct: 3,
} as const

function withAssumptions(
  partial: Pick<
    DealInputs,
    'name' | 'askingPrice' | 'units' | 'avgInPlaceRent' | 'avgMarketRent' | 'closingAndRehab' | 'offerPrice'
  > &
    Partial<DealInputs>,
): DealInputs {
  const units = partial.units
  const avgInPlaceRent = partial.avgInPlaceRent
  const avgMarketRent = partial.avgMarketRent
  return {
    name: partial.name,
    askingPrice: partial.askingPrice,
    units,
    yearBuilt: partial.yearBuilt ?? null,
    occupancyPct: partial.occupancyPct ?? MARKET_ASSUMPTIONS.occupancyPct,
    rentMode: partial.rentMode ?? 'average',
    avgInPlaceRent,
    avgMarketRent,
    unitRents:
      partial.unitRents ??
      normalizeUnitRents(undefined, Math.min(units, 12), avgInPlaceRent, avgMarketRent),
    ltvPct: partial.ltvPct ?? MARKET_ASSUMPTIONS.ltvPct,
    interestRatePct: partial.interestRatePct ?? MARKET_ASSUMPTIONS.interestRatePct,
    amortYears: partial.amortYears ?? MARKET_ASSUMPTIONS.amortYears,
    ioYears: partial.ioYears ?? MARKET_ASSUMPTIONS.ioYears,
    expenseRatioPct: partial.expenseRatioPct ?? MARKET_ASSUMPTIONS.expenseRatioPct,
    rentGrowthPct: partial.rentGrowthPct ?? MARKET_ASSUMPTIONS.rentGrowthPct,
    otherIncomePerUnit: partial.otherIncomePerUnit ?? MARKET_ASSUMPTIONS.otherIncomePerUnit,
    closingAndRehab: partial.closingAndRehab,
    holdYears: partial.holdYears ?? MARKET_ASSUMPTIONS.holdYears,
    exitCapPct: partial.exitCapPct ?? MARKET_ASSUMPTIONS.exitCapPct,
    sellingCostsPct: partial.sellingCostsPct ?? MARKET_ASSUMPTIONS.sellingCostsPct,
    offerPrice: partial.offerPrice,
  }
}

/** The deal in the reference screens: 10 units at a $1,400,000 ask. Offer starts at the ask. */
export function tenUnitExample(): DealInputs {
  return withAssumptions({
    name: '10-Unit Example',
    askingPrice: 1_400_000,
    units: 10,
    avgInPlaceRent: 1340,
    avgMarketRent: 1500,
    closingAndRehab: 50_000,
    offerPrice: 1_400_000,
  })
}

export function auburnDuplex(): DealInputs {
  return withAssumptions({
    name: 'Auburn Duplex',
    askingPrice: 370_000,
    units: 2,
    avgInPlaceRent: 1450,
    avgMarketRent: 1650,
    closingAndRehab: 20_000,
    offerPrice: 315_000,
  })
}

export function singleFamily(): DealInputs {
  return withAssumptions({
    name: 'Single-Family',
    askingPrice: 268_000,
    units: 1,
    avgInPlaceRent: 1850,
    avgMarketRent: 2100,
    closingAndRehab: 18_000,
    offerPrice: 225_000,
  })
}

export function clearDeal(): DealInputs {
  return withAssumptions({
    name: '',
    askingPrice: 0,
    units: 1,
    avgInPlaceRent: 0,
    avgMarketRent: 0,
    closingAndRehab: 0,
    offerPrice: 0,
    unitRents: [],
  })
}

export type PresetId = 'ten-unit' | 'duplex' | 'sfr' | 'clear'

export const PRESETS: { id: PresetId; label: string; build: () => DealInputs }[] = [
  { id: 'ten-unit', label: '10-Unit Example', build: tenUnitExample },
  { id: 'duplex', label: 'Auburn Duplex', build: auburnDuplex },
  { id: 'sfr', label: 'Single-Family', build: singleFamily },
  { id: 'clear', label: 'Clear / New Deal', build: clearDeal },
]
