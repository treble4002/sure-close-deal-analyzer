import { sanitizeDeal } from './deal'
import type { DealInputs } from './types'

const STORAGE_KEY = 'five-minute-deal-analyzer.v1'

export type SavedDeal = {
  id: string
  savedAt: number
  deal: DealInputs
}

export function loadSavedDeals(): SavedDeal[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(readSaved)
      .filter((deal): deal is SavedDeal => deal !== null)
      .sort((a, b) => b.savedAt - a.savedAt)
  } catch {
    return []
  }
}

export function writeSavedDeals(deals: SavedDeal[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deals))
    return true
  } catch {
    return false
  }
}

export function upsertSavedDeal(deals: SavedDeal[], entry: SavedDeal): SavedDeal[] {
  const next = deals.filter((deal) => deal.id !== entry.id)
  next.push({ ...entry, deal: sanitizeDeal(entry.deal) })
  next.sort((a, b) => b.savedAt - a.savedAt)
  return next
}

function readSaved(value: unknown): SavedDeal | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Partial<SavedDeal>
  if (typeof record.id !== 'string' || typeof record.savedAt !== 'number' || !record.deal) return null
  try {
    return {
      id: record.id,
      savedAt: record.savedAt,
      deal: sanitizeDeal(record.deal as DealInputs),
    }
  } catch {
    return null
  }
}

export function newDealId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `deal-${Date.now()}-${Math.random().toString(16).slice(2)}`
}
