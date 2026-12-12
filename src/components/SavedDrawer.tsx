import { useEffect, useRef } from 'react'
import { analyze } from '../lib/finance'
import { formatMoney, formatMultiple, formatPct } from '../lib/format'
import type { SavedDeal } from '../lib/storage'

type Props = {
  open: boolean
  deals: SavedDeal[]
  activeId: string | null
  onClose: () => void
  onOpen: (deal: SavedDeal) => void
  onDelete: (id: string) => void
}

export function SavedDrawer({ open, deals, activeId, onClose, onOpen, onDelete }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  const scored = deals.map((entry) => ({ entry, analysis: analyze(entry.deal) }))
  const finiteIrrs = scored.map((row) => row.analysis.irr).filter((rate): rate is number => rate !== null)
  const bestIrr = finiteIrrs.length > 1 ? Math.max(...finiteIrrs) : null

  return (
    <div className="fixed inset-0 z-40">
      <button type="button" className="absolute inset-0 bg-[#1c1915]/40" aria-label="Close saved deals" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Saved deals"
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-card shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold">Saved deals</h2>
            <p className="mt-1 text-sm leading-5 text-muted">Stored on this phone or laptop. Nothing is uploaded.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
          >
            Close
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {scored.length === 0 ? (
            <p className="rounded-2xl bg-paper px-4 py-6 text-sm leading-6 text-muted">
              No deals saved yet. Run a screen, then tap Save. You can reopen it here and line the cap rate, DSCR, and IRR
              up against the next one.
            </p>
          ) : (
            <ul className="space-y-3">
              {scored.map(({ entry, analysis }) => {
                const name = entry.deal.name.trim() || 'Untitled deal'
                const best = bestIrr !== null && analysis.irr === bestIrr
                return (
                  <li key={entry.id} className="rounded-2xl border border-line p-3">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => onOpen(entry)} className="min-h-11 flex-1 text-left">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{name}</span>
                          {entry.id === activeId ? (
                            <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                              Open
                            </span>
                          ) : null}
                          {best ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                              Highest IRR
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1 block text-sm text-muted">
                          {entry.deal.units} {entry.deal.units === 1 ? 'unit' : 'units'} · offer{' '}
                          {formatMoney(entry.deal.offerPrice)}
                        </span>
                        <span className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm tabular-nums">
                          <span>Cap {formatPct(analysis.goingInCapRate)}</span>
                          <span>DSCR {formatMultiple(analysis.goingInDscr)}</span>
                          <span>CoC {formatPct(analysis.avgCashOnCash)}</span>
                          <span>IRR {formatPct(analysis.irr)}</span>
                        </span>
                        <span className="mt-2 block text-xs text-muted">
                          Saved{' '}
                          {new Date(entry.savedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${name}`}
                        onClick={() => onDelete(entry.id)}
                        className="min-h-11 min-w-11 rounded-full border border-line text-sm font-semibold text-rose-700"
                      >
                        Del
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}
