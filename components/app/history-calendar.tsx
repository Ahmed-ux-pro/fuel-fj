'use client'

import { useState } from 'react'
import { Droplet, Flame } from 'lucide-react'
import { EMPTY_DAY, dateKey, dayTotals, parseKey, type DayLogs } from '@/lib/storage'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const R = 15
const C = 2 * Math.PI * R

export function HistoryCalendar({ days, todayKey }: { days: DayLogs; todayKey: string }) {
  const [selected, setSelected] = useState(todayKey)
  const today = parseKey(todayKey)
  const keys = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - 29 + i)
    return dateKey(d)
  })
  const leading = (parseKey(keys[0]).getDay() + 6) % 7

  const logged = keys.filter((k) => days[k] && (days[k].waterMl > 0 || days[k].custom.length > 0 || Object.values(days[k].eaten).some(Boolean)))

  const sel = days[selected] ?? EMPTY_DAY
  const selTotals = dayTotals(sel)
  const selDate = parseKey(selected)

  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-4 rounded-3xl bg-card p-4 ring-1 ring-border">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="history-heading" className="text-sm font-medium text-muted-foreground">
          Last 30 days
        </h2>
        <p className="font-mono text-xs text-muted-foreground">{`${logged.length}/30 logged`}</p>
      </div>

      <div className="grid grid-cols-7 gap-y-1" role="group" aria-label="Daily fuel history">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="pb-1 text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <span key={`pad-${i}`} aria-hidden="true" />
        ))}
        {keys.map((key) => {
          const log = days[key]
          const target = log?.target
          const totals = log ? dayTotals(log) : null
          const food = target && totals ? Math.min(1, totals.kcal / target.kcal) : 0
          const water = target && log ? Math.min(1, log.waterMl / target.waterMl) : 0
          const isToday = key === todayKey
          const isSelected = key === selected
          const date = parseKey(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={isSelected}
              aria-label={`${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${Math.round(food * 100)}% calories, ${Math.round(water * 100)}% water`}
              className="flex flex-col items-center gap-0.5 rounded-xl py-0.5 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="relative flex size-9 items-center justify-center">
                <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
                  <circle cx="18" cy="18" r={R} fill="none" strokeWidth="3" className="stroke-secondary" />
                  {food > 0 && (
                    <circle
                      cx="18"
                      cy="18"
                      r={R}
                      fill="none"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={C}
                      strokeDashoffset={C * (1 - food)}
                      className="stroke-accent"
                    />
                  )}
                </svg>
                <span
                  className={cn(
                    'relative flex size-6 items-center justify-center rounded-full font-mono text-xs transition-colors',
                    isSelected ? 'bg-foreground text-background' : isToday ? 'font-bold text-foreground' : log ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {date.getDate()}
                </span>
              </span>
              <span
                className={cn(
                  'h-1 w-4 rounded-full',
                  water >= 1 ? 'bg-primary' : water > 0 ? 'bg-primary/35' : 'bg-transparent',
                )}
                aria-hidden="true"
              />
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full ring-2 ring-accent" />
          Calories
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-4 rounded-full bg-primary" />
          Water goal
        </span>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-3" aria-live="polite">
        <p className="text-sm font-medium text-foreground">
          {selected === todayKey ? 'Today' : selDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
        </p>
        {sel.target ? (
          <div className="grid grid-cols-2 gap-2">
            <Stat icon={Flame} tone="text-accent" value={`${selTotals.kcal.toLocaleString('en-US')}`} sub={`/ ${sel.target.kcal.toLocaleString('en-US')} kcal`} />
            <Stat icon={Droplet} tone="text-primary" value={(sel.waterMl / 1000).toFixed(1)} sub={`/ ${(sel.target.waterMl / 1000).toFixed(1)} L`} />
            <p className="col-span-2 font-mono text-xs text-muted-foreground">
              {`P ${selTotals.protein}g · C ${selTotals.carbs}g · F ${selTotals.fat}g`}
            </p>
            {sel.custom.length > 0 && (
              <ul className="col-span-2 flex flex-wrap gap-1.5">
                {sel.custom.map((m) => (
                  <li key={m.id} className="rounded-full bg-card px-2.5 py-1 text-xs text-foreground">
                    {m.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing saved for this day.</p>
        )}
      </div>
    </section>
  )
}

function Stat({ icon: Icon, tone, value, sub }: { icon: typeof Flame; tone: string; value: string; sub: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-card p-2.5">
      <Icon className={cn('size-4 shrink-0', tone)} aria-hidden="true" />
      <p className="min-w-0 truncate font-mono text-sm text-foreground">
        {value}
        <span className="text-xs text-muted-foreground">{` ${sub}`}</span>
      </p>
    </div>
  )
}
