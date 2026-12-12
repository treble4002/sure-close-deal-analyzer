export type RentMode = 'average' | 'perUnit'

export type UnitRent = {
  inPlace: number
  market: number
}

/** Everything the screen can edit, including the offer the slider is on. */
export type DealInputs = {
  name: string
  askingPrice: number
  units: number
  yearBuilt: number | null
  occupancyPct: number
  rentMode: RentMode
  avgInPlaceRent: number
  avgMarketRent: number
  unitRents: UnitRent[]
  ltvPct: number
  interestRatePct: number
  amortYears: number
  ioYears: number
  expenseRatioPct: number
  rentGrowthPct: number
  otherIncomePerUnit: number
  closingAndRehab: number
  holdYears: number
  exitCapPct: number
  sellingCostsPct: number
  offerPrice: number
}

export type DebtKind = 'io' | 'amort'

export type ProFormaYear = {
  year: number
  debtKind: DebtKind
  avgRentPerUnit: number
  grossPotentialRent: number
  vacancyLoss: number
  effectiveGrossIncome: number
  otherIncome: number
  totalIncome: number
  expenses: number
  noi: number
  debtService: number
  cashFlow: number
  /** Property cash flow divided by cash invested. Null when no cash is in the deal. */
  cashOnCash: number | null
}

export type LeveragePosition = 'positive' | 'negative' | 'neutral' | 'cash'

export type VerdictTone = 'works' | 'close' | 'misses' | 'empty'

export type VerdictCheck = {
  id: 'dscr' | 'leverage' | 'onePercent' | 'cashOnCash'
  label: string
  phrase: string
  pass: boolean
  detail: string
}

export type Verdict = {
  tone: VerdictTone
  title: string
  summary: string
  checks: VerdictCheck[]
}

export type Analysis = {
  units: number
  inPlaceRentPerUnit: number
  marketRentPerUnit: number
  inPlaceMonthlyRent: number
  marketMonthlyRent: number
  offerPrice: number
  askingPrice: number
  /** Offer / asking − 1. Null when asking is 0. */
  priceVsAsking: number | null
  pricePerUnit: number | null
  loanAmount: number
  downPayment: number
  totalCashRequired: number
  annualAmortizingDebtService: number
  annualInterestOnlyDebtService: number
  goingInNoi: number
  exitNoi: number
  noiGrowth: number | null
  goingInCapRate: number | null
  /** Exit-year NOI divided by the offer price, not by the sale price. */
  exitCapOnOffer: number | null
  capSpreadBps: number | null
  /** Going-in NOI / full amortizing debt service. */
  goingInDscr: number | null
  interestRate: number
  ltv: number
  leverage: LeveragePosition | null
  onePercentInPlace: number | null
  onePercentPostReno: number | null
  maxOfferInPlace: number
  maxOfferPostReno: number
  years: ProFormaYear[]
  /** Average of cash-on-cash for years 1 through the hold. Year 0 is the takeover snapshot. */
  avgCashOnCash: number | null
  holdYears: number
  ioYears: number
  amortYears: number
  exitCapRate: number
  exitValue: number | null
  sellingCostsAmount: number | null
  /** Payments of principal actually made before the sale. Interest-only months are excluded. */
  amortizingMonths: number
  loanPayoff: number
  netSaleProceeds: number | null
  equityMultiple: number | null
  /** (total distributions − cash in) / cash in / years. Not compounded. */
  averageAnnualReturn: number | null
  /** Newton-Raphson IRR on equity cash flows. Null when it cannot be solved. */
  irr: number | null
  /** t = 0 is the cash invested, as a negative number. The last flow includes the sale. */
  cashFlows: number[]
  verdict: Verdict
}
