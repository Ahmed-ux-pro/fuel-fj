'use client'

import Image from 'next/image'
import { CalendarClock, Check, ChevronRight, Dumbbell, Plus, ThermometerSun, Trash2 } from 'lucide-react'
import { CLIMATES, type MealId, type MealTarget, type Plan } from '@/lib/nutrition'
import type { CustomMeal, Totals, WaterIntakeEntry } from '@/lib/storage'
import type { WorkoutSummary } from '@/lib/training'
import { CustomThumb } from './meals-screen'
import { cn } from '@/lib/utils'
import type { ProfileState } from './fuel-app'
import type { Tab } from './bottom-nav'
import { WaterGlass } from './water-glass'

export function TodayScreen({
  plan,
  profile,
  meals,
  eaten,
  custom,
  totals: consumed,
  onToggleMeal,
  onAddMeal,
  onRemoveCustom,
  waterMl,
  waterEntries,
  waterHistory,
  onAddWater,
  onUpdateWater,
  onRemoveWater,
  workoutSummary,
  onNavigate,
  measurementDue,
}: {
  plan: Plan
  profile: ProfileState
  meals: MealTarget[]
  eaten: Partial<Record<MealId, boolean>>
  custom: CustomMeal[]
  totals: Totals
  onToggleMeal: (id: MealId) => void
  onAddMeal: (slot?: MealId) => void
  onRemoveCustom: (id: string) => void
  waterMl: number
  waterEntries: WaterIntakeEntry[]
  waterHistory: { date: string; consumedMl: number; targetMl: number }[]
  onAddWater: (amountMl: number) => void
  onUpdateWater: (id: string, amountMl: number) => void
  onRemoveWater: (id: string) => void
  workoutSummary: WorkoutSummary
  onNavigate: (tab: Tab) => void
  measurementDue: boolean
}) {
  const customBySlot = new Map(custom.map((meal) => [meal.slot, meal]))

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary" suppressHydrationWarning>
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground text-balance">Fuel</h1>
        <p className="-mt-1 text-sm leading-relaxed text-muted-foreground">Your daily meals, hydration and progress.</p>
        <button
          type="button"
          onClick={() => onNavigate('exercise')}
          className="flex w-fit items-center gap-3 rounded-full bg-card py-1.5 pl-3 pr-2 text-sm text-foreground ring-1 ring-border transition-colors hover:bg-secondary"
        >
          <span className="flex items-center gap-1.5">
            <Dumbbell className="size-4 text-accent" aria-hidden="true" />
            {`${workoutSummary.todayMinutes} min logged`}
          </span>
          <span className="flex items-center gap-1.5">
            <ThermometerSun className="size-4 text-primary" aria-hidden="true" />
            {CLIMATES[profile.climate].label}
            {profile.humid ? ', humid' : ''}
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Open today&apos;s workout log</span>
        </button>
      </header>

      {measurementDue && (
        <section className="flex items-start gap-3 rounded-3xl bg-accent/15 p-4 ring-1 ring-accent/40" aria-label="Monthly check-in">
          <CalendarClock className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-2">
            <p className="text-sm leading-relaxed text-foreground">
              <span className="font-medium">Monthly check-in.</span> Update your weight, height and age so your targets stay accurate.
            </p>
            <button
              type="button"
          onClick={() => onNavigate('profile')}
              className="h-9 w-fit rounded-full bg-foreground px-4 text-sm font-medium text-background"
            >
              Update now
            </button>
          </div>
        </section>
      )}

      <CalorieCard plan={plan} consumed={consumed} workoutSummary={workoutSummary} creditPercent={profile.workoutCreditPercent} />
      <WaterGlass
        water={plan.water}
        drankMl={waterMl}
        entries={waterEntries}
        history={waterHistory}
        onAdd={onAddWater}
        onUpdate={onUpdateWater}
        onRemove={onRemoveWater}
      />

      <section aria-labelledby="meals-heading" className="flex flex-col gap-3 rounded-3xl bg-card p-5 ring-1 ring-border">
        <div className="flex items-center justify-between">
          <h2 id="meals-heading" className="text-sm font-medium text-muted-foreground">
            Meals
          </h2>
            <span className="text-xs text-muted-foreground">{meals.length} meal slots</span>
        </div>
        <ul className="flex flex-col gap-2">
          {meals.map((meal) => {
            const logged = customBySlot.get(meal.id)
            const done = !!eaten[meal.id] || !!logged
            return (
              <li key={meal.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => logged ? onAddMeal(meal.id) : onToggleMeal(meal.id)}
                  aria-pressed={done}
                  aria-label={logged ? `Replace your ${meal.name.toLowerCase()} meal` : done ? `Undo ${meal.name} as eaten` : `Mark ${meal.name} as eaten`}
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-2 text-left transition-colors active:scale-[0.99]',
                    done ? 'bg-secondary' : 'hover:bg-secondary/60',
                  )}
                >
                  {logged ? (
                    <CustomThumb meal={logged} size="size-12" />
                  ) : (
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                      <Image src={meal.image || '/placeholder.svg'} alt="" fill sizes="48px" className="object-cover" />
                    </span>
                  )}
                  <span className="flex flex-1 flex-col">
                    <span className={cn('font-medium text-foreground', done && !logged && 'line-through decoration-muted-foreground')}>
                      {logged ? logged.name : meal.name}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {`${logged ? logged.kcal : meal.kcal} kcal · ${logged ? logged.protein : meal.protein}g protein${logged ? ' · your meal' : ''}`}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full transition-all duration-300',
                      done ? 'scale-100 bg-accent text-accent-foreground' : 'scale-90 ring-2 ring-inset ring-border',
                    )}
                    aria-hidden="true"
                  >
                    {done && <Check className="size-4" />}
                  </span>
                </button>
                {logged && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustom(logged.id)}
                    aria-label={`Remove ${logged.name} and restore suggested ${meal.name}`}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        <button
          type="button"
          onClick={() => onAddMeal()}
          className="flex h-11 items-center justify-center gap-2 rounded-full border border-dashed border-input text-sm font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add a meal — camera, gallery or manual
        </button>
      </section>
    </div>
  )
}

const RADIUS = 80
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function CalorieCard({
  plan,
  consumed,
  workoutSummary,
  creditPercent,
}: {
  plan: Plan
  consumed: { kcal: number; protein: number; carbs: number; fat: number }
  workoutSummary: WorkoutSummary
  creditPercent: number
}) {
  const creditedKcal = plan.workoutCreditKcal
  const baselineTarget = plan.baselineTarget
  const progress = Math.min(1, consumed.kcal / plan.target)
  const remaining = Math.max(0, plan.target - consumed.kcal)

  return (
    <section aria-labelledby="cal-heading" className="flex flex-col gap-6 rounded-3xl bg-card p-5 ring-1 ring-border">
      <div className="flex items-center justify-between gap-3">
        <h2 id="cal-heading" className="text-sm font-medium text-muted-foreground">
          Calories
        </h2>
        <span className="rounded-full bg-secondary px-3 py-1 font-mono text-xs text-foreground">
          {`${Math.round(progress * 100)}% of goal`}
        </span>
      </div>
      <div className="relative mx-auto size-48">
        <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="100" cy="100" r={RADIUS} fill="none" strokeWidth="16" className="stroke-secondary" />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            className="stroke-accent transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center" aria-live="polite">
          <span className="font-mono text-4xl font-semibold text-foreground">{remaining.toLocaleString('en-US')}</span>
          <span className="text-sm text-muted-foreground">kcal left</span>
          <span className="mt-1 font-mono text-xs text-muted-foreground">{`${consumed.kcal.toLocaleString('en-US')} kcal eaten`}</span>
          <span className="font-mono text-xs text-muted-foreground">{`of ${plan.target.toLocaleString('en-US')} kcal`}</span>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-3 text-xs">
        <div className="flex flex-col gap-1"><dt className="text-muted-foreground">Baseline target</dt><dd className="font-mono font-medium text-foreground">{baselineTarget.toLocaleString()} kcal</dd></div>
        <div className="flex flex-col gap-1"><dt className="text-muted-foreground">Workout credit</dt><dd className="font-mono font-medium text-foreground">+{creditedKcal.toLocaleString()} kcal</dd></div>
        <div className="col-span-2 border-t border-border pt-2 text-muted-foreground">Estimated burn ~{workoutSummary.todayFuelKcal.toLocaleString()} kcal · {creditPercent}% credited</div>
      </dl>
      <div className="flex flex-col gap-3">
        <MacroBar label="Protein" eaten={consumed.protein} target={plan.protein.grams} barClass="bg-primary" />
        <MacroBar label="Carbs" eaten={consumed.carbs} target={plan.carbs.grams} barClass="bg-accent" />
        <MacroBar label="Fat" eaten={consumed.fat} target={plan.fat.grams} barClass="bg-foreground" />
      </div>
    </section>
  )
}

function MacroBar({ label, eaten, target, barClass }: { label: string; eaten: number; target: number; barClass: string }) {
  const pct = Math.min(100, (eaten / target) * 100)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="font-mono text-muted-foreground">
          <span className="text-foreground">{eaten}</span>
          {` / ${target} g`}
        </span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-label={`${label} eaten`}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={eaten}
      >
        <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', barClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
