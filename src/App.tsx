import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { InputsScreen } from './components/InputsScreen'
import { ReviewScreen } from './components/ReviewScreen'
import { SavedDrawer } from './components/SavedDrawer'
import { analyze } from './lib/finance'
import { PRESETS, tenUnitExample, type PresetId } from './lib/presets'
import { decodeDeal, encodeDeal } from './lib/share'
import { loadSavedDeals, newDealId, upsertSavedDeal, writeSavedDeals, type SavedDeal } from './lib/storage'
import type { DealInputs } from './lib/types'

type View = 'inputs' | 'review'

function initialDeal(): { deal: DealInputs; fromShare: boolean } {
  if (typeof window === 'undefined') return { deal: tenUnitExample(), fromShare: false }
  const encoded = new URLSearchParams(window.location.search).get('d')
  if (!encoded) return { deal: tenUnitExample(), fromShare: false }
  const decoded = decodeDeal(encoded)
  if (!decoded) return { deal: tenUnitExample(), fromShare: false }
  return { deal: decoded, fromShare: true }
}

export function App() {
  const [boot] = useState(initialDeal)
  const [deal, setDeal] = useState<DealInputs>(boot.deal)
  const [fromShare, setFromShare] = useState(boot.fromShare)
  const [view, setView] = useState<View>(boot.fromShare ? 'review' : 'inputs')
  const [presetId, setPresetId] = useState<PresetId | null>(boot.fromShare ? null : 'ten-unit')
  const [saved, setSaved] = useState<SavedDeal[]>(() => loadSavedDeals())
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [message, setMessage] = useState('')
  const timer = useRef<number | null>(null)
  const analysis = useMemo(() => analyze(deal), [deal])

  useEffect(() => {
    document.title = deal.name.trim()
      ? `${deal.name.trim()} · 5-Minute Deal Analyzer`
      : '5-Minute Real Estate Deal Analyzer'
  }, [deal.name])

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  function flash(text: string) {
    setMessage(text)
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 3200)
  }

  function editDeal(next: DealInputs) {
    setPresetId(null)
    setFromShare(false)
    setDeal(next)
  }

  function applyPreset(id: PresetId) {
    const preset = PRESETS.find((item) => item.id === id)
    if (!preset) return
    setPresetId(id)
    setActiveSavedId(null)
    setFromShare(false)
    setDeal(preset.build())
  }

  function setOffer(price: number) {
    setPresetId(null)
    setDeal((current) => ({ ...current, offerPrice: Math.max(0, price) }))
  }

  function saveDeal() {
    const name = deal.name.trim() || `${deal.units}-unit deal`
    const nextDeal = { ...deal, name }
    const id = activeSavedId ?? newDealId()
    const next = upsertSavedDeal(saved, { id, savedAt: Date.now(), deal: nextDeal })
    if (!writeSavedDeals(next)) {
      flash('This browser blocked saving on the device.')
      return
    }
    setSaved(next)
    setActiveSavedId(id)
    if (nextDeal.name !== deal.name) setDeal(nextDeal)
    flash('Saved on this device.')
  }

  function openSaved(entry: SavedDeal) {
    setDeal(entry.deal)
    setPresetId(null)
    setActiveSavedId(entry.id)
    setFromShare(false)
    setView('review')
    setDrawerOpen(false)
  }

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  function deleteSaved(id: string) {
    const next = saved.filter((entry) => entry.id !== id)
    if (!writeSavedDeals(next)) {
      flash('This browser blocked the change.')
      return
    }
    setSaved(next)
    if (activeSavedId === id) setActiveSavedId(null)
  }

  async function shareDeal() {
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set('d', encodeDeal(deal))
    const href = url.toString()
    window.history.replaceState(null, '', href)
    try {
      await navigator.clipboard.writeText(href)
      flash('Link copied. It opens on this exact offer.')
    } catch {
      flash('The link is in the address bar. Copy it from there.')
    }
  }

  const title = deal.name.trim() || 'Untitled property'

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink-soft" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
                <path d="M6 16 16 8l10 8" stroke="#e0a21b" strokeWidth="2.2" strokeLinejoin="round" />
                <path d="M10 15.2V24h12v-8.8" stroke="#fffdf8" strokeWidth="2.2" strokeLinejoin="round" />
              </svg>
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-deep">Real estate</p>
              <h1 className="text-xl font-semibold tracking-tight">5-Minute Deal Analyzer</h1>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex">
            <HeaderButton label="Deals" count={saved.length} onClick={() => setDrawerOpen(true)} testId="open-saved" />
            <HeaderButton label="Save" onClick={saveDeal} testId="save-deal" />
            <HeaderButton label="Share" onClick={() => void shareDeal()} testId="share-deal" />
          </div>
        </header>

        <p className="mt-4 max-w-xl text-sm leading-6 text-muted">
          Screen a rental before the spreadsheet. Drag the offer and every return moves with it.
        </p>

        {message ? (
          <p role="status" className="mt-4 rounded-xl bg-ink-soft px-4 py-2 text-sm text-white">
            {message}
          </p>
        ) : null}
        {fromShare && !message ? (
          <p className="mt-4 rounded-xl border border-line bg-card px-4 py-2 text-sm text-ink">
            Opened from a shared link. This is the same deal, down to the offer price.
          </p>
        ) : null}

        <div
          className="sticky top-0 z-20 -mx-4 mt-4 mb-5 bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6"
          role="tablist"
          aria-label="Steps"
        >
          <div className="grid grid-cols-2 rounded-full border border-line bg-card p-1">
            <TabButton
              selected={view === 'inputs'}
              onClick={() => setView('inputs')}
              testId="tab-inputs"
              index="1"
              label="Deal Inputs"
            />
            <TabButton
              selected={view === 'review'}
              onClick={() => setView('review')}
              testId="tab-review"
              index="2"
              label="Review Deal"
            />
          </div>
        </div>

        {view === 'review' ? (
          <div className="mb-4">
            <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          </div>
        ) : null}

        {view === 'inputs' ? (
          <InputsScreen
            deal={deal}
            presetId={presetId}
            onChange={editDeal}
            onPreset={applyPreset}
            onReview={() => setView('review')}
          />
        ) : (
          <ReviewScreen deal={deal} analysis={analysis} onOffer={setOffer} onEdit={() => setView('inputs')} />
        )}

        <footer className="mt-8 border-t border-line pt-4 text-xs leading-5 text-muted">
          Built for Bert and Lauren. Deals stay in this browser until you copy a share link. Nothing here requires an
          account.
        </footer>
      </div>

      <SavedDrawer
        open={drawerOpen}
        deals={saved}
        activeId={activeSavedId}
        onClose={closeDrawer}
        onOpen={openSaved}
        onDelete={deleteSaved}
      />
    </div>
  )
}

function HeaderButton({
  label,
  count,
  onClick,
  testId,
}: {
  label: string
  count?: number
  onClick: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm font-semibold"
    >
      {label}
      {count ? (
        <span className="rounded-full bg-[#fff4d8] px-1.5 text-xs text-ink">{count}</span>
      ) : null}
    </button>
  )
}

function TabButton({
  selected,
  onClick,
  testId,
  index,
  label,
}: {
  selected: boolean
  onClick: () => void
  testId: string
  index: string
  label: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      data-testid={testId}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-2 text-sm font-semibold ${
        selected ? 'bg-ink-soft text-white' : 'text-muted'
      }`}
    >
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
          selected ? 'bg-white/15 text-white' : 'bg-paper text-ink'
        }`}
      >
        {index}
      </span>
      {label}
    </button>
  )
}
