'use client'

import { CalendarClock, ChevronDown, ChevronRight, Dumbbell, Pencil, Plus, ThermometerSun, Trash2 } from 'lucide-react'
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
  onEditMeal,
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
  onEditMeal: (meal: CustomMeal) => void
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

      <WaterGlass
        water={plan.water}
        drankMl={waterMl}
        entries={waterEntries}
        history={waterHistory}
        onAdd={onAddWater}
        onUpdate={onUpdateWater}
        onRemove={onRemoveWater}
      />

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <section aria-labelledby="daily-nutrition-heading" className="flex min-w-0 flex-col gap-3 rounded-3xl bg-card p-3 ring-1 ring-border">
          <h2 id="daily-nutrition-heading" className="text-sm font-medium text-muted-foreground">Daily nutrition</h2>
          <div className="grid grid-cols-4 gap-1">
            <NutritionBar label="Calories" shortLabel="kcal" eaten={consumed.kcal} target={plan.target} unit="kcal" color="bg-primary" />
            <NutritionBar label="Protein" shortLabel="P·g" eaten={consumed.protein} target={plan.protein.grams} unit="g" color="bg-accent" />
            <NutritionBar label="Fats" shortLabel="F·g" eaten={consumed.fat} target={plan.fat.grams} unit="g" color="bg-foreground" />
            <NutritionBar label="Carbohydrates" shortLabel="C·g" eaten={consumed.carbs} target={plan.carbs.grams} unit="g" color="bg-muted-foreground" />
          </div>
        </section>

        <section aria-labelledby="meals-heading" className="flex min-w-0 flex-col gap-3 rounded-3xl bg-card p-3 ring-1 ring-border">
          <div className="flex items-center justify-between gap-2">
            <h2 id="meals-heading" className="text-sm font-medium text-muted-foreground">Meals</h2>
            <span className="text-xs text-muted-foreground">{meals.length} meal sections</span>
          </div>
          <div className="flex flex-col gap-2">
            {meals.map((meal) => {
              const entries = custom.filter((item) => item.slot === meal.id)
              const totalKcal = entries.length
                ? entries.reduce((sum, item) => sum + Math.round(item.kcal * (item.quantity ?? 1)), 0)
                : eaten[meal.id] ? meal.kcal : 0
              return (
                <details key={meal.id} open className="group rounded-2xl bg-secondary/60 p-3">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl text-left marker:hidden [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{meal.name}</span>
                      <span className="block text-xs text-muted-foreground">{entries.length} food{entries.length === 1 ? '' : 's'} · {totalKcal.toLocaleString()} kcal</span>
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="flex flex-col gap-2 pt-2">
                    {entries.length ? (
                      <ul className="flex flex-col gap-2">
                        {entries.map((item) => {
                          const quantity = item.quantity ?? 1
                          return (
                            <li key={item.id} className="flex min-w-0 items-center gap-2 rounded-xl bg-card p-2">
                              <CustomThumb meal={item} size="size-9" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                                <p className="text-xs leading-relaxed text-muted-foreground">{quantity} × {item.servingSize || 'serving'} · {Math.round(item.kcal * quantity).toLocaleString()} kcal</p>
                                <p className="text-xs text-muted-foreground">P {Math.round(item.protein * quantity)}g · F {Math.round(item.fat * quantity)}g · C {Math.round(item.carbs * quantity)}g</p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button type="button" onClick={() => onEditMeal(item)} aria-label={`Edit ${item.name} in ${meal.name}`} className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="size-4" aria-hidden="true" /></button>
                                <button type="button" onClick={() => onRemoveCustom(item.id)} aria-label={`Delete ${item.name} from ${meal.name}`} className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="size-4" aria-hidden="true" /></button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    ) : eaten[meal.id] ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-card p-3 text-xs text-muted-foreground">
                        <span>Suggested meal logged · {meal.kcal.toLocaleString()} kcal</span>
                        <button type="button" onClick={() => onToggleMeal(meal.id)} className="min-h-9 shrink-0 rounded-full px-3 font-medium text-foreground">Undo</button>
                      </div>
                    ) : (
                      <p className="rounded-xl bg-card p-3 text-xs leading-relaxed text-muted-foreground">No foods logged yet. Add individual foods to keep your daily totals accurate.</p>
                    )}
                    <button type="button" onClick={() => onAddMeal(meal.id)} className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-dashed border-input text-sm font-medium text-foreground transition-colors hover:bg-card">
                      <Plus className="size-4" aria-hidden="true" /> Add food to {meal.name.toLowerCase()}
                    </button>
                  </div>
                </details>
              )
            })}
          </div>
        </section>
      </div>
      <CalorieCard plan={plan} consumed={consumed} workoutSummary={workoutSummary} creditPercent={profile.workoutCreditPercent} />
    </div>
  )
}

function NutritionBar({ label, shortLabel, eaten, target, unit, color }: {
  label: string
  shortLabel: string
  eaten: number
  target: number
  unit: string
  color: string
}) {
  const pct = target > 0 ? Math.min(100, eaten / target * 100) : 0
  const compact = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)

  return (
    <div className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-secondary/60 px-0 py-2" title={`${label}: ${eaten.toLocaleString()} of ${target.toLocaleString()} ${unit}`}>
      <span className="whitespace-nowrap text-[8px] font-medium text-foreground" aria-hidden="true">{shortLabel}</span>
      <div className="flex h-20 w-3 items-end overflow-hidden rounded-full bg-background" role="progressbar" aria-label={`${label} consumed`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(eaten, target)} aria-valuetext={`${eaten.toLocaleString()} of ${target.toLocaleString()} ${unit}`}>
        <div className={cn('w-full rounded-full transition-[height] duration-500', color)} style={{ height: `${pct}%` }} />
      </div>
      <span className="whitespace-nowrap text-center font-mono text-[8px] leading-tight text-foreground">{compact(eaten)}</span>
      <span className="whitespace-nowrap text-center font-mono text-[8px] leading-tight text-muted-foreground">{compact(target)}</span>
      <span className="sr-only">{label}</span>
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
