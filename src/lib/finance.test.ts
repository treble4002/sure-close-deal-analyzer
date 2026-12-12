import { describe, expect, it } from 'vitest'
import { sanitizeDeal } from './deal'
import {
  amortizingPayment,
  analyze,
  irr,
  netPresentValue,
  remainingBalance,
} from './finance'
import { formatDelta, roundTo } from './format'
import { auburnDuplex, singleFamily, tenUnitExample } from './presets'

function closedFormBalance(principal: number, annualRate: number, amortYears: number, payments: number): number {
  const monthlyRate = annualRate / 12
  const totalMonths = amortYears * 12
  return (
    principal *
    ((1 + monthlyRate) ** totalMonths - (1 + monthlyRate) ** payments) /
    ((1 + monthlyRate) ** totalMonths - 1)
  )
}

/** Independent solver used only to cross-check Newton-Raphson. */
function bisectIrr(cashflows: number[]): number {
  let low = -0.9
  let high = 5
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2
    if (netPresentValue(mid, cashflows) > 0) low = mid
    else high = mid
  }
  return (low + high) / 2
}

describe('10-unit example math', () => {
  const base = tenUnitExample()

  it('builds takeover NOI of $94,656 from rent, vacancy, other income, and 40% of EGI', () => {
    const result = analyze(base)
    const year0 = result.years[0]
    expect(year0.avgRentPerUnit).toBe(1340)
    expect(year0.grossPotentialRent).toBe(160_800)
    expect(year0.vacancyLoss).toBe(8_040)
    expect(year0.effectiveGrossIncome).toBe(152_760)
    expect(year0.otherIncome).toBe(3_000)
    expect(year0.totalIncome).toBe(155_760)
    expect(year0.expenses).toBe(61_104)
    expect(year0.noi).toBe(94_656)
    expect(result.goingInNoi).toBe(94_656)
  })

  it('at a $1,400,000 offer: cap rate 6.76% and amortizing DSCR 1.34x', () => {
    const result = analyze({ ...base, offerPrice: 1_400_000 })
    expect(roundTo(result.goingInCapRate! * 100, 2)).toBe(6.76)
    expect(roundTo(result.goingInDscr!, 2)).toBe(1.34)
    expect(result.loanAmount).toBe(980_000)
    expect(result.annualInterestOnlyDebtService).toBe(58_800)
    expect(result.leverage).toBe('positive')
    expect(result.totalCashRequired).toBe(470_000)
  })

  it('at a $1,200,000 offer: cap rate 7.89%, DSCR 1.57x, 1% rule 1.12% and 1.25%', () => {
    const result = analyze({ ...base, offerPrice: 1_200_000 })
    expect(roundTo(result.goingInCapRate! * 100, 2)).toBe(7.89)
    expect(roundTo(result.goingInDscr!, 2)).toBe(1.57)
    expect(roundTo(result.onePercentInPlace! * 100, 2)).toBe(1.12)
    expect(roundTo(result.onePercentPostReno! * 100, 2)).toBe(1.25)
    expect(result.priceVsAsking).toBeCloseTo(1_200_000 / 1_400_000 - 1, 8)
    expect(formatDelta(result.priceVsAsking)).toBe('-14.3% vs asking')
    expect(result.maxOfferInPlace).toBe(1_340_000)
    expect(result.maxOfferPostReno).toBe(1_500_000)
    expect(result.loanAmount).toBe(840_000)
    expect(result.totalCashRequired).toBe(410_000)
  })

  it('steps rent from in-place to market in year 2, then grows 3% from year 3', () => {
    const result = analyze(base)
    const rents = result.years.map((year) => year.avgRentPerUnit)
    expect(rents[0]).toBe(1340)
    expect(rents[1]).toBe(1340)
    expect(rents[2]).toBe(1500)
    expect(rents[3]).toBeCloseTo(1545, 2)
    expect(rents[4]).toBeCloseTo(1591.35, 2)
    expect(rents[5]).toBeCloseTo(1639.0905, 2)

    expect(result.years[2].noi).toBe(105_600)
    expect(result.years[3].grossPotentialRent).toBe(185_400)
    expect(result.years[3].noi).toBe(108_678)
    expect(result.years[5].noi).toBe(115_113.79)
    expect(result.exitNoi).toBe(115_113.79)

    expect(result.years[0].debtKind).toBe('io')
    expect(result.years[1].debtKind).toBe('io')
    expect(result.years[2].debtKind).toBe('io')
    expect(result.years[3].debtKind).toBe('amort')
    expect(result.years[5].debtKind).toBe('amort')
    expect(result.years[0].debtService).toBe(58_800)
    expect(result.years[3].debtService).toBe(result.annualAmortizingDebtService)
  })

  it('keeps the loan balance flat through the interest-only years, then amortizes', () => {
    const result = analyze({ ...base, offerPrice: 1_400_000 })
    expect(result.amortizingMonths).toBe(36)
    expect(result.ioYears).toBe(2)

    const balance = remainingBalance({
      principal: 980_000,
      annualRate: 0.06,
      amortYears: 30,
      amortizingMonths: 36,
    })
    expect(result.loanPayoff).toBe(balance)
    expect(Math.abs(balance - closedFormBalance(980_000, 0.06, 30, 36))).toBeLessThan(1)

    const untouched = remainingBalance({
      principal: 980_000,
      annualRate: 0.06,
      amortYears: 30,
      amortizingMonths: 0,
    })
    expect(untouched).toBe(980_000)

    const ifIoWasIgnored = remainingBalance({
      principal: 980_000,
      annualRate: 0.06,
      amortYears: 30,
      amortizingMonths: 60,
    })
    expect(balance).toBeGreaterThan(ifIoWasIgnored + 1000)

    const allInterestOnly = analyze({ ...base, ioYears: 5, offerPrice: 1_400_000 })
    expect(allInterestOnly.amortizingMonths).toBe(0)
    expect(allInterestOnly.loanPayoff).toBe(980_000)
    expect(allInterestOnly.years.every((year) => year.debtKind === 'io')).toBe(true)
  })

  it('solves IRR with Newton-Raphson so the equity cash flows have a present value near zero', () => {
    expect(irr([-100, 110])).toBeCloseTo(0.1, 8)
    expect(irr([-100, 0, 121])).toBeCloseTo(0.1, 8)
    expect(irr([-100, 300])).toBeCloseTo(2, 6)
    expect(irr([100, 100])).toBeNull()
    expect(amortizingPayment(120_000, 0, 10)).toBe(1000)

    for (const offerPrice of [1_400_000, 1_200_000]) {
      const result = analyze({ ...base, offerPrice })
      expect(result.irr).not.toBeNull()
      expect(Math.abs(netPresentValue(result.irr!, result.cashFlows))).toBeLessThan(0.05)
      expect(result.irr!).toBeCloseTo(bisectIrr(result.cashFlows), 6)
      expect(result.cashFlows).toHaveLength(result.holdYears + 1)
      expect(result.cashFlows[0]).toBe(-result.totalCashRequired)
      expect(result.cashFlows[1]).toBe(result.years[1].cashFlow)
      expect(result.cashFlows[5]).toBeCloseTo(result.years[5].cashFlow + result.netSaleProceeds!, 2)
    }

    const richerOffer = analyze({ ...base, offerPrice: 1_200_000 })
    const askingOffer = analyze({ ...base, offerPrice: 1_400_000 })
    expect(richerOffer.irr!).toBeGreaterThan(askingOffer.irr!)
    expect(richerOffer.equityMultiple!).toBeGreaterThan(1)
    expect(askingOffer.exitValue).toBeCloseTo(115_113.79 / 0.07, 0)
  })

  it('averages cash-on-cash across the hold years and scores the buy box in plain language', () => {
    const atAsking = analyze({ ...base, offerPrice: 1_400_000 })
    const holdYears = atAsking.years.filter((year) => year.year >= 1)
    const manualAvg = holdYears.reduce((sum, year) => sum + (year.cashOnCash ?? 0), 0) / holdYears.length
    expect(atAsking.avgCashOnCash).toBeCloseTo(manualAvg, 10)

    expect(atAsking.verdict.tone).toBe('close')
    expect(atAsking.verdict.checks.find((check) => check.id === 'dscr')?.pass).toBe(true)
    expect(atAsking.verdict.checks.find((check) => check.id === 'leverage')?.pass).toBe(true)
    expect(atAsking.verdict.checks.find((check) => check.id === 'onePercent')?.pass).toBe(false)
    expect(atAsking.verdict.summary).toContain('$1,340,000')
    expect(atAsking.verdict.summary).toContain('$1,500,000')

    const discounted = analyze({ ...base, offerPrice: 1_200_000 })
    expect(discounted.verdict.tone).toBe('works')
    expect(discounted.verdict.checks.every((check) => check.pass)).toBe(true)
    expect(discounted.verdict.title).toBe('This offer works')
  })
})

describe('presets and per-unit rent', () => {
  it('matches the duplex and single-family starter deals', () => {
    const duplex = auburnDuplex()
    expect(duplex.units).toBe(2)
    expect(duplex.askingPrice).toBe(370_000)
    expect(duplex.offerPrice).toBe(315_000)
    expect(duplex.avgInPlaceRent).toBe(1450)
    expect(duplex.avgMarketRent).toBe(1650)
    expect(duplex.closingAndRehab).toBe(20_000)

    const house = singleFamily()
    expect(house.units).toBe(1)
    expect(house.askingPrice).toBe(268_000)
    expect(house.offerPrice).toBe(225_000)
    expect(house.avgInPlaceRent).toBe(1850)
    expect(house.avgMarketRent).toBe(2100)
    expect(house.closingAndRehab).toBe(18_000)
    expect(analyze(house).verdict.tone).toBe('misses')
    expect(analyze(house).maxOfferInPlace).toBe(185_000)
    expect(analyze(house).maxOfferPostReno).toBe(210_000)
  })

  it('blends per-unit rents into the property pro forma', () => {
    const deal = sanitizeDeal({
      ...tenUnitExample(),
      units: 2,
      rentMode: 'perUnit',
      avgInPlaceRent: 0,
      avgMarketRent: 0,
      unitRents: [
        { inPlace: 1000, market: 1500 },
        { inPlace: 1800, market: 1700 },
      ],
      offerPrice: 200_000,
      askingPrice: 200_000,
    })
    const result = analyze(deal)
    expect(result.inPlaceRentPerUnit).toBe(1400)
    expect(result.marketRentPerUnit).toBe(1600)
    expect(result.years[0].grossPotentialRent).toBe(33_600)
    expect(result.inPlaceMonthlyRent).toBe(2800)
  })
})
