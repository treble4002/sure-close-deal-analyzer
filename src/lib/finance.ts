import { resolveRents, sanitizeDeal } from './deal'
import {
  formatMoney,
  formatMultiple,
  formatPct,
  money,
} from './format'
import type {
  Analysis,
  DealInputs,
  LeveragePosition,
  ProFormaYear,
  Verdict,
  VerdictCheck,
} from './types'

/** Buy-box lines the verdict uses. Visible in the checklist copy. */
export const DSCR_TARGET = 1.25
export const COC_TARGET = 0.08
export const ONE_PERCENT = 0.01

/**
 * Monthly principal-and-interest on a fully amortizing loan.
 * The payment is rounded to the cent, the way a lender quotes it.
 * A zero rate falls back to straight principal over the term.
 */
export function amortizingPayment(principal: number, annualRate: number, amortYears: number): number {
  if (principal <= 0) return 0
  const months = Math.max(1, Math.round(amortYears * 12))
  if (annualRate <= 0) return money(principal / months)
  const monthlyRate = annualRate / 12
  const factor = (1 + monthlyRate) ** months
  return money((principal * monthlyRate * factor) / (factor - 1))
}

/**
 * Balance after `amortizingMonths` of the standard payment.
 * Interest-only months are not passed in: the caller only counts months that pay principal.
 * Interest is rounded to the cent each month so the schedule matches a lender amortization.
 */
export function remainingBalance(args: {
  principal: number
  annualRate: number
  amortYears: number
  amortizingMonths: number
}): number {
  const principal = Math.max(0, args.principal)
  const months = Math.max(0, Math.round(args.amortizingMonths))
  if (principal === 0 || months === 0) return money(principal)
  const payment = amortizingPayment(principal, args.annualRate, args.amortYears)
  const monthlyRate = args.annualRate > 0 ? args.annualRate / 12 : 0
  let balance = principal
  for (let i = 0; i < months; i++) {
    if (balance <= 0) return 0
    const interest = money(balance * monthlyRate)
    let principalPaid = money(payment - interest)
    if (principalPaid > balance) principalPaid = balance
    if (principalPaid < 0) principalPaid = 0
    balance = money(balance - principalPaid)
  }
  return balance
}

export function netPresentValue(rate: number, cashflows: number[]): number {
  let total = 0
  for (let t = 0; t < cashflows.length; t++) {
    total += cashflows[t] / (1 + rate) ** t
  }
  return total
}

/**
 * Internal rate of return by Newton-Raphson.
 * Tries several starting guesses. Returns null when the flows do not change sign
 * or the solver cannot land on a rate whose present value is about zero.
 */
export function irr(cashflows: number[]): number | null {
  if (cashflows.length < 2) return null
  if (!cashflows.some((flow) => flow > 0) || !cashflows.some((flow) => flow < 0)) return null
  const guesses = [0.1, 0.15, 0.05, 0, 0.3, 0.5, 1, -0.2, 2, -0.5]
  for (const guess of guesses) {
    const solved = newtonIrr(cashflows, guess)
    if (solved !== null && Math.abs(netPresentValue(solved, cashflows)) < 1e-4) return solved
  }
  return null
}

function newtonIrr(cashflows: number[], guess: number): number | null {
  let rate = guess
  for (let iteration = 0; iteration < 60; iteration++) {
    if (rate <= -0.999999) return null
    let npv = 0
    let derivative = 0
    for (let t = 0; t < cashflows.length; t++) {
      const base = 1 + rate
      if (base <= 0) return null
      npv += cashflows[t] / base ** t
      if (t > 0) derivative -= (t * cashflows[t]) / base ** (t + 1)
    }
    if (Math.abs(npv) < 1e-10) return rate
    if (!Number.isFinite(derivative) || Math.abs(derivative) < 1e-14) return null
    const next = rate - npv / derivative
    if (!Number.isFinite(next) || next <= -0.999999) return null
    if (Math.abs(next - rate) < 1e-12) return next
    rate = next
  }
  return null
}

function debtKindForYear(year: number, ioYears: number): 'io' | 'amort' {
  const loanYear = Math.max(1, year)
  return loanYear <= ioYears ? 'io' : 'amort'
}

function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

function buildVerdict(analysis: Omit<Analysis, 'verdict'>): Verdict {
  const maxLine = `The highest price that hits the 1% rule is ${formatMoney(analysis.maxOfferInPlace)} on today's rent and ${formatMoney(analysis.maxOfferPostReno)} on post-reno rent.`

  if (analysis.offerPrice <= 0) {
    return {
      tone: 'empty',
      title: 'Set an offer to score it',
      summary: `Move the slider once a price and rent are in. ${maxLine}`,
      checks: [],
    }
  }

  const dscr = analysis.goingInDscr
  const coc = analysis.avgCashOnCash
  const dscrPass = analysis.loanAmount <= 0 || (dscr !== null && dscr >= DSCR_TARGET)
  const leveragePass = analysis.leverage === 'positive' || analysis.leverage === 'cash'
  const onePercentPass = analysis.onePercentInPlace !== null && analysis.onePercentInPlace >= ONE_PERCENT
  const cocPass = analysis.totalCashRequired <= 0 || (coc !== null && coc >= COC_TARGET)

  const checks: VerdictCheck[] = [
    {
      id: 'dscr',
      label: 'DSCR',
      phrase: 'DSCR',
      pass: dscrPass,
      detail:
        analysis.loanAmount <= 0
          ? 'All cash, so there is no loan payment to cover.'
          : `${formatMultiple(dscr)} on the full amortizing payment. The line is ${formatMultiple(DSCR_TARGET)}.`,
    },
    {
      id: 'leverage',
      label: 'Positive leverage',
      phrase: 'leverage',
      pass: leveragePass,
      detail:
        analysis.leverage === 'cash'
          ? 'All cash. Nothing is borrowed against this price.'
          : analysis.leverage === 'positive'
            ? `Cap rate ${formatPct(analysis.goingInCapRate)} is above the ${formatPct(analysis.interestRate)} interest rate.`
            : analysis.leverage === 'neutral'
              ? `Cap rate equals the ${formatPct(analysis.interestRate)} interest rate.`
              : `Cap rate ${formatPct(analysis.goingInCapRate)} is below the ${formatPct(analysis.interestRate)} interest rate.`,
    },
    {
      id: 'onePercent',
      label: '1% rule',
      phrase: 'the 1% rule',
      pass: onePercentPass,
      detail: `${formatPct(analysis.onePercentInPlace)} in-place and ${formatPct(analysis.onePercentPostReno)} post-reno, against a 1.00% benchmark on today's rent.`,
    },
    {
      id: 'cashOnCash',
      label: 'Cash-on-cash',
      phrase: 'cash-on-cash',
      pass: cocPass,
      detail:
        analysis.totalCashRequired <= 0
          ? 'No cash left in the deal.'
          : `${formatPct(coc)} average over years 1–${analysis.holdYears}. The line used here is ${formatPct(COC_TARGET, 0)}.`,
    },
  ]

  const passed = checks.filter((check) => check.pass).map((check) => check.phrase)
  const failed = checks.filter((check) => !check.pass).map((check) => check.phrase)
  const passClause = passed.length === 0 ? '' : passed.length === 1 ? `${joinAnd(passed)} clears` : `${joinAnd(passed)} clear`
  const failClause =
    failed.length === 0
      ? ''
      : failed.length === 1
        ? `${joinAnd(failed)} misses the buy box`
        : `${joinAnd(failed)} miss the buy box`

  if (analysis.goingInNoi <= 0) {
    return {
      tone: 'misses',
      title: 'No income to underwrite',
      summary: `Takeover NOI is zero at these rents and expenses. ${maxLine}`,
      checks,
    }
  }

  if (failed.length === 0) {
    const dscrBit =
      analysis.loanAmount <= 0
        ? 'There is no loan on this offer'
        : `Going-in DSCR is ${formatMultiple(dscr)} on a fully amortizing payment`
    const leverageBit =
      analysis.leverage === 'cash' ? 'it is all cash' : 'the cap rate beats the interest rate'
    const cashBit =
      analysis.totalCashRequired <= 0
        ? 'no cash is left in the deal'
        : `cash-on-cash averages ${formatPct(coc)}`
    return {
      tone: 'works',
      title: 'This offer works',
      summary: `${dscrBit}, ${leverageBit}, in-place rent clears the 1% rule, and ${cashBit}. ${maxLine}`,
      checks,
    }
  }

  const weakDebt = dscr !== null && dscr < 1
  const negativeCash = coc !== null && coc < 0
  const debtAndLeverage = dscr !== null && dscr < DSCR_TARGET && analysis.leverage === 'negative'
  const tone = weakDebt || negativeCash || debtAndLeverage || failed.length >= 3 ? 'misses' : 'close'

  if (tone === 'misses') {
    return {
      tone,
      title: 'This price misses the buy box',
      summary: `At ${formatMoney(analysis.offerPrice)}, ${failClause}. ${maxLine}`,
      checks,
    }
  }

  const lead = [passClause, failClause].filter(Boolean).join('. ')
  return {
    tone,
    title: 'This offer is close',
    summary: `${lead}. ${maxLine}`,
    checks,
  }
}

/**
 * Full deal math.
 *
 * Rent timing matches the 10-unit walkthrough: Year 0 and Year 1 stay at in-place rent,
 * Year 2 steps to post-reno market rent, and the growth rate compounds from Year 3 on.
 * Occupancy stays flat. Other income is a flat dollar amount per unit. Operating expenses
 * are the expense ratio times effective gross income (not total income).
 *
 * Going-in DSCR always uses the 30-year amortizing payment, including during interest-only
 * years, so the IO period cannot make the ratio look safer than the loan really is.
 * The pro forma cash flow uses interest-only debt service for the first IO loan years
 * (Year 0 repeats Year 1) and the amortizing payment after that.
 * The loan balance at exit only counts principal paid after the IO period.
 */
export function analyze(input: DealInputs): Analysis {
  const deal = sanitizeDeal(input)
  const rents = resolveRents(deal)
  const units = deal.units
  const offer = deal.offerPrice
  const asking = deal.askingPrice
  const occupancy = deal.occupancyPct / 100
  const expenseRatio = deal.expenseRatioPct / 100
  const growth = deal.rentGrowthPct / 100
  const ltv = deal.ltvPct / 100
  const rate = deal.interestRatePct / 100
  const exitCap = deal.exitCapPct / 100
  const sellingCostRate = deal.sellingCostsPct / 100
  const hold = deal.holdYears
  const ioYears = deal.ioYears

  const loanAmount = money(offer * ltv)
  const downPayment = money(Math.max(0, offer - loanAmount))
  const totalCashRequired = money(downPayment + deal.closingAndRehab)
  const monthlyPayment = amortizingPayment(loanAmount, rate, deal.amortYears)
  const annualAmort = money(monthlyPayment * 12)
  const annualIo = money(money(loanAmount * (rate / 12)) * 12)

  const years: ProFormaYear[] = []
  for (let year = 0; year <= hold; year++) {
    const avgRentPerUnit =
      year <= 1 ? rents.inPlacePerUnit : rents.marketPerUnit * (1 + growth) ** (year - 2)
    const grossPotentialRent = money(avgRentPerUnit * units * 12)
    const vacancyLoss = money(grossPotentialRent * (1 - occupancy))
    const effectiveGrossIncome = money(grossPotentialRent - vacancyLoss)
    const otherIncome = money(deal.otherIncomePerUnit * units * 12)
    const totalIncome = money(effectiveGrossIncome + otherIncome)
    const expenses = money(effectiveGrossIncome * expenseRatio)
    const noi = money(totalIncome - expenses)
    const debtKind = debtKindForYear(year, ioYears)
    const debtService = debtKind === 'io' ? annualIo : annualAmort
    const cashFlow = money(noi - debtService)
    const cashOnCash = totalCashRequired > 0 ? cashFlow / totalCashRequired : null
    years.push({
      year,
      debtKind,
      avgRentPerUnit,
      grossPotentialRent,
      vacancyLoss,
      effectiveGrossIncome,
      otherIncome,
      totalIncome,
      expenses,
      noi,
      debtService,
      cashFlow,
      cashOnCash,
    })
  }

  const goingIn = years[0]
  const exit = years[hold]
  const goingInCapRate = offer > 0 ? goingIn.noi / offer : null
  const exitCapOnOffer = offer > 0 ? exit.noi / offer : null
  const capSpreadBps =
    goingInCapRate !== null && exitCapOnOffer !== null
      ? Math.round((exitCapOnOffer - goingInCapRate) * 10000)
      : null
  const goingInDscr = annualAmort > 0 ? goingIn.noi / annualAmort : null
  const noiGrowth = goingIn.noi !== 0 ? exit.noi / goingIn.noi - 1 : null

  const operatingYears = years.filter((year) => year.year >= 1)
  const cocValues = operatingYears
    .map((year) => year.cashOnCash)
    .filter((value): value is number => value !== null)
  const avgCashOnCash = cocValues.length
    ? cocValues.reduce((sum, value) => sum + value, 0) / cocValues.length
    : null

  const amortizingMonths = Math.max(0, hold - ioYears) * 12
  const loanPayoff = remainingBalance({
    principal: loanAmount,
    annualRate: rate,
    amortYears: deal.amortYears,
    amortizingMonths,
  })

  const exitValue = exit.noi > 0 && exitCap > 0 ? money(exit.noi / exitCap) : null
  const sellingCostsAmount = exitValue !== null ? money(exitValue * sellingCostRate) : null
  const netSaleProceeds =
    exitValue !== null && sellingCostsAmount !== null
      ? money(exitValue - sellingCostsAmount - loanPayoff)
      : null

  const cashFlows: number[] = [-totalCashRequired]
  for (const year of operatingYears) {
    const sale = year.year === hold && netSaleProceeds !== null ? netSaleProceeds : 0
    cashFlows.push(money(year.cashFlow + sale))
  }

  const distributions = cashFlows.slice(1).reduce((sum, flow) => sum + flow, 0)
  const equityMultiple = totalCashRequired > 0 ? distributions / totalCashRequired : null
  const averageAnnualReturn =
    totalCashRequired > 0 ? (distributions - totalCashRequired) / totalCashRequired / hold : null
  const solvedIrr = totalCashRequired > 0 ? irr(cashFlows) : null

  const inPlaceMonthlyRent = rents.inPlacePerUnit * units
  const marketMonthlyRent = rents.marketPerUnit * units

  let leverage: LeveragePosition | null
  if (loanAmount <= 0) leverage = 'cash'
  else if (goingInCapRate === null) leverage = null
  else if (Math.abs(goingInCapRate - rate) < 0.0000005) leverage = 'neutral'
  else leverage = goingInCapRate > rate ? 'positive' : 'negative'

  const partial = {
    units,
    inPlaceRentPerUnit: rents.inPlacePerUnit,
    marketRentPerUnit: rents.marketPerUnit,
    inPlaceMonthlyRent,
    marketMonthlyRent,
    offerPrice: offer,
    askingPrice: asking,
    priceVsAsking: asking > 0 ? offer / asking - 1 : null,
    pricePerUnit: units > 0 ? offer / units : null,
    loanAmount,
    downPayment,
    totalCashRequired,
    annualAmortizingDebtService: annualAmort,
    annualInterestOnlyDebtService: annualIo,
    goingInNoi: goingIn.noi,
    exitNoi: exit.noi,
    noiGrowth,
    goingInCapRate,
    exitCapOnOffer,
    capSpreadBps,
    goingInDscr,
    interestRate: rate,
    ltv,
    leverage,
    onePercentInPlace: offer > 0 ? inPlaceMonthlyRent / offer : null,
    onePercentPostReno: offer > 0 ? marketMonthlyRent / offer : null,
    maxOfferInPlace: inPlaceMonthlyRent / ONE_PERCENT,
    maxOfferPostReno: marketMonthlyRent / ONE_PERCENT,
    years,
    avgCashOnCash,
    holdYears: hold,
    ioYears,
    amortYears: deal.amortYears,
    exitCapRate: exitCap,
    exitValue,
    sellingCostsAmount,
    amortizingMonths,
    loanPayoff,
    netSaleProceeds,
    equityMultiple,
    averageAnnualReturn,
    irr: solvedIrr,
    cashFlows,
  }

  return { ...partial, verdict: buildVerdict(partial) }
}
