import { sanitizeDeal } from './deal'
import { clearDeal } from './presets'
import type { DealInputs, RentMode, UnitRent } from './types'

type Payload = {
  v: 1
  n: string
  a: number
  u: number
  y: number | null
  o: number
  c: number
  m: 0 | 1
  r: number
  k: number
  ur?: [number, number][]
  l: number
  i: number
  am: number
  io: number
  e: number
  g: number
  oi: number
  x: number
  h: number
  ec: number
  s: number
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function encodeDeal(deal: DealInputs): string {
  const clean = sanitizeDeal(deal)
  const payload: Payload = {
    v: 1,
    n: clean.name,
    a: clean.askingPrice,
    u: clean.units,
    y: clean.yearBuilt,
    o: clean.offerPrice,
    c: clean.occupancyPct,
    m: clean.rentMode === 'perUnit' ? 1 : 0,
    r: clean.avgInPlaceRent,
    k: clean.avgMarketRent,
    l: clean.ltvPct,
    i: clean.interestRatePct,
    am: clean.amortYears,
    io: clean.ioYears,
    e: clean.expenseRatioPct,
    g: clean.rentGrowthPct,
    oi: clean.otherIncomePerUnit,
    x: clean.closingAndRehab,
    h: clean.holdYears,
    ec: clean.exitCapPct,
    s: clean.sellingCostsPct,
  }
  if (clean.rentMode === 'perUnit') {
    payload.ur = clean.unitRents.map((row) => [row.inPlace, row.market])
  }
  return encodeJson(payload)
}

export function decodeDeal(encoded: string): DealInputs | null {
  try {
    const payload = decodeJson(encoded) as Partial<Payload> | null
    if (!payload || typeof payload !== 'object') return null
    const base = clearDeal()
    const mode: RentMode = payload.m === 1 ? 'perUnit' : 'average'
    const unitRents: UnitRent[] = Array.isArray(payload.ur)
      ? payload.ur
          .filter((row): row is [number, number] => Array.isArray(row) && row.length >= 2)
          .map((row) => ({
            inPlace: num(row[0], 0),
            market: num(row[1], 0),
          }))
      : base.unitRents
    return sanitizeDeal({
      name: typeof payload.n === 'string' ? payload.n : '',
      askingPrice: num(payload.a, 0),
      units: num(payload.u, 1),
      yearBuilt: typeof payload.y === 'number' ? payload.y : null,
      occupancyPct: num(payload.c, base.occupancyPct),
      rentMode: mode,
      avgInPlaceRent: num(payload.r, 0),
      avgMarketRent: num(payload.k, 0),
      unitRents,
      ltvPct: num(payload.l, base.ltvPct),
      interestRatePct: num(payload.i, base.interestRatePct),
      amortYears: num(payload.am, base.amortYears),
      ioYears: num(payload.io, base.ioYears),
      expenseRatioPct: num(payload.e, base.expenseRatioPct),
      rentGrowthPct: num(payload.g, base.rentGrowthPct),
      otherIncomePerUnit: num(payload.oi, base.otherIncomePerUnit),
      closingAndRehab: num(payload.x, 0),
      holdYears: num(payload.h, base.holdYears),
      exitCapPct: num(payload.ec, base.exitCapPct),
      sellingCostsPct: num(payload.s, base.sellingCostsPct),
      offerPrice: num(payload.o, 0),
    })
  } catch {
    return null
  }
}

function encodeJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decodeJson(encoded: string): unknown {
  const padLength = (4 - (encoded.length % 4)) % 4
  const base64 = encoded.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat(padLength)
  const binary = atob(base64)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function dealSearchParam(deal: DealInputs): string {
  return `d=${encodeURIComponent(encodeDeal(deal))}`
}
