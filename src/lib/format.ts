export function money(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

export function roundTo(n: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(n * factor) / factor
}

export function formatMoney(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  const cents = Math.round(Math.abs(n) * 100) % 100
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents === 0 ? 0 : 2,
    maximumFractionDigits: cents === 0 ? 0 : 2,
  })
}

export function formatAccounting(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n < 0) return `(${formatMoney(Math.abs(n))})`
  return formatMoney(n)
}

export function formatPct(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${(n * 100).toFixed(digits)}%`
}

export function formatSignedPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  const value = n * 100
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

export function formatDelta(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—'
  if (Math.abs(n) < 0.00005) return 'At asking'
  const value = n * 100
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}% vs asking`
}

export function formatMultiple(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${n.toFixed(digits)}x`
}

export function formatBps(bps: number | null): string {
  if (bps === null || !Number.isFinite(bps)) return '—'
  const sign = bps > 0 ? '+' : ''
  return `${sign}${bps} bps`
}

export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return '—'
  const sign = n < 0 ? '−' : ''
  const abs = Math.abs(n)
  if (abs >= 1_000_000) {
    const scaled = abs / 1_000_000
    return `${sign}$${scaled >= 10 ? scaled.toFixed(0) : scaled.toFixed(1)}M`
  }
  if (abs >= 1000) return `${sign}$${Math.round(abs / 1000)}K`
  return formatMoney(n)
}

export function formatNumberInput(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return ''
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

export function parseNumberInput(raw: string): number | null {
  const cleaned = raw.replace(/[$,%\s]/g, '').replace(/,/g, '')
  if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : null
}
