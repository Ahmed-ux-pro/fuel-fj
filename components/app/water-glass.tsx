'use client'

import { useState } from 'react'
import { Droplets, Minus, Plus, Trash2 } from 'lucide-react'
import { GLASS_ML, type Plan } from '@/lib/nutrition'
import type { WaterIntakeEntry } from '@/lib/storage'
import { cn } from '@/lib/utils'

const QUICK_AMOUNTS = [150, 250, 500, 750]
const toLitres = (millilitres: number) => (Math.round(millilitres / 100) / 10).toFixed(1)

export function WaterGlass({
  water,
  drankMl,
  entries,
  history,
  onAdd,
  onUpdate,
  onRemove,
}: {
  water: Plan['water']
  drankMl: number
  entries: WaterIntakeEntry[]
  history: { date: string; consumedMl: number; targetMl: number }[]
  onAdd: (amountMl: number) => void
  onUpdate: (id: string, amountMl: number) => void
  onRemove: (id: string) => void
}) {
  const [customAmount, setCustomAmount] = useState('')
  const targetMl = water.totalMl
  const pct = targetMl > 0 ? Math.min(100, (drankMl / targetMl) * 100) : 0
  const remainingMl = Math.max(0, targetMl - drankMl)

  function addCustom(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount = Number(customAmount)
    if (!Number.isInteger(amount) || amount < 1 || amount > 2000) return
    onAdd(amount)
    setCustomAmount('')
  }

  return (
    <section aria-labelledby="water-heading" className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="water-heading" className="text-sm font-medium text-muted-foreground">Hydration today</h2>
          <p className="font-mono text-3xl font-semibold text-foreground" aria-live="polite">
            {(drankMl / 1000).toFixed(2)}<span className="text-base font-normal text-muted-foreground"> / {toLitres(targetMl)} L</span>
          </p>
        </div>
        <span className={cn('rounded-full px-3 py-1 text-xs font-medium', pct >= 100 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground')}>
          {pct >= 100 ? 'Goal reached' : `${Math.round(remainingMl)} ml left`}
        </span>
      </div>

      <div className="flex items-center justify-center gap-6 py-1">
        <button type="button" onClick={() => { const latest = entries.at(-1); if (!latest) return; const next = latest.amountMl - GLASS_ML; if (next > 0) onUpdate(latest.id, next); else onRemove(latest.id) }} disabled={drankMl === 0} aria-label="Remove about one glass of water" className="flex size-12 items-center justify-center rounded-full bg-secondary text-foreground transition-transform active:scale-90 disabled:opacity-40">
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <WaterCupFill pct={pct} onAdd={() => onAdd(GLASS_ML)} />
        <button type="button" onClick={() => onAdd(GLASS_ML)} aria-label={`Add ${GLASS_ML} millilitres of water`} className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-90">
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{Math.round(pct)}% complete</span><span>{entries.length} logged entr{entries.length === 1 ? 'y' : 'ies'}</span></div>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Quick add water">
        {QUICK_AMOUNTS.map((amount) => <button key={amount} type="button" onClick={() => onAdd(amount)} className="min-h-11 rounded-full bg-secondary px-3 text-sm font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground">+{amount} ml</button>)}
      </div>
      <form onSubmit={addCustom} className="flex items-end gap-2">
        <label htmlFor="custom-water-amount" className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">Custom amount<input id="custom-water-amount" type="number" inputMode="numeric" min={1} max={2000} step={50} value={customAmount} onChange={(event) => setCustomAmount(event.target.value)} placeholder="e.g. 350 ml" className="min-h-11 rounded-xl border border-input bg-background px-3 text-base text-foreground" /></label>
        <button type="submit" disabled={!customAmount || Number(customAmount) < 1 || Number(customAmount) > 2000} aria-label="Add custom water amount" className="flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"><Plus className="size-4" />Add</button>
      </form>

      <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
        <WaterStat label="Body baseline" ml={water.baseMl} />
        <WaterStat label="Workout est." ml={water.exerciseMl} />
        <WaterStat label="Weather" ml={water.weatherMl} />
      </dl>
      <p className="text-xs leading-relaxed text-muted-foreground">Workout fluid is a general estimate, not a measurement. The daily target is capped at 5 L; avoid drinking large amounts quickly.</p>

      {entries.length > 0 && <div className="flex flex-col gap-2 border-t border-border pt-3">
        <h3 className="text-sm font-medium text-foreground">Today&apos;s entries</h3>
        <ul className="flex flex-col gap-2">{entries.map((entry) => <li key={entry.id} className="flex items-center gap-2 rounded-xl bg-secondary p-2">
          <span className="flex min-w-0 flex-1 flex-col"><span className="text-xs text-muted-foreground">{new Date(entry.loggedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span><span className="sr-only">Water amount in milliliters</span></span>
          <label className="flex items-center gap-1 text-xs text-muted-foreground"><input aria-label={`Edit water amount logged at ${new Date(entry.loggedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`} type="number" min={1} max={2000} step={50} value={entry.amountMl} onChange={(event) => { const next = Number(event.target.value); if (Number.isInteger(next) && next > 0 && next <= 2000) onUpdate(entry.id, next) }} className="h-10 w-24 rounded-lg border border-input bg-card px-2 text-right font-mono text-sm text-foreground" /> ml</label>
          <button type="button" onClick={() => onRemove(entry.id)} aria-label={`Remove ${entry.amountMl} ml water entry`} className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive"><Trash2 className="size-4" /></button>
        </li>)}</ul>
      </div>}

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium text-foreground">Past 7 days</h3><Droplets className="size-4 text-primary" aria-hidden="true" /></div>
        <ul className="flex flex-col gap-2">{history.map((day) => {
          const progress = day.targetMl > 0 ? Math.min(100, day.consumedMl / day.targetMl * 100) : 0
          const date = new Date(`${day.date}T12:00:00`)
          return <li key={day.date} className="grid grid-cols-[3rem_1fr_auto] items-center gap-2 text-xs"><span className="text-muted-foreground">{date.toLocaleDateString('en-US', { weekday: 'short' })}</span><span className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label={`${date.toLocaleDateString('en-US', { weekday: 'long' })} hydration`} aria-valuemin={0} aria-valuemax={day.targetMl} aria-valuenow={day.consumedMl}><span className="block h-full rounded-full bg-primary" style={{ width: `${progress}%` }} /></span><span className="font-mono text-foreground">{toLitres(day.consumedMl)} L</span></li>
        })}</ul>
      </div>
    </section>
  )
}

const GLASS_SHAPE = 'polygon(0% 0%, 100% 0%, 86% 100%, 14% 100%)'

function WaterCupFill({ pct, onAdd }: { pct: number; onAdd: () => void }) {
  const waveBottom = pct <= 0 ? '-12%' : pct >= 100 ? '108%' : `${pct}%`

  return (
    <button type="button" onClick={onAdd} aria-label={`Add one glass of water. Daily goal ${Math.round(pct)}% complete.`} className="group relative h-52 w-36 rounded-xl transition-transform duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
      <span className="absolute inset-0 bg-border" style={{ clipPath: GLASS_SHAPE }} aria-hidden="true" />
      <span className="absolute inset-1 overflow-hidden bg-primary" style={{ clipPath: GLASS_SHAPE }} aria-hidden="true">
        <span className="absolute -left-[80%] aspect-square w-[260%] animate-[spin_7s_linear_infinite] rounded-[42%] bg-secondary transition-[bottom] duration-700 ease-out motion-reduce:animate-none" style={{ bottom: waveBottom }} />
        <span className="absolute left-[20%] top-[8%] h-[72%] w-2 -rotate-6 rounded-full bg-card/35" />
      </span>
      <span className="absolute inset-x-0 bottom-4 text-center font-mono text-sm font-semibold text-primary-foreground" aria-hidden="true">{pct > 12 ? `${Math.round(pct)}%` : ''}</span>
      <span className="absolute inset-x-0 top-1/3 text-center text-xs font-medium text-muted-foreground opacity-80 group-hover:opacity-100" aria-hidden="true">{pct < 55 ? 'Tap to drink' : ''}</span>
    </button>
  )
}

function WaterStat({ label, ml }: { label: string; ml: number }) {
  return <div className="flex flex-col gap-0.5"><dt className="text-[11px] leading-tight text-muted-foreground">{label}</dt><dd className="font-mono text-sm font-medium text-foreground">{`+${ml.toLocaleString('en-US')} ml`}</dd></div>
}
