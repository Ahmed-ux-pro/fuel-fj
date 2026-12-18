'use client'

import { CalendarClock, ChevronDown, ChevronRight, Dumbbell, Pencil, Plus, ThermometerSun, Trash2 } from 'lucide-react'
import { CLIMATES, type MealId, type MealTarget, type Plan } from '@/lib/nutrition'
import type { CustomMeal, Totals, WaterIntakeEntry } from '@/lib/storage'
import type { WorkoutSummary } from '@/lib/training'
import { CustomThumb } from './meals-screen'
import { CalorieCard, DailyNutritionProgress } from './nutrition-progress'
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
  nextReminder,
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
  nextReminder: { title: string; when: string } | null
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

      <section aria-label="Daily snapshot" className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-border">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted-foreground">Calories remaining</span>
            <span className="font-mono text-2xl font-semibold text-foreground">
              {Math.max(0, plan.target - consumed.kcal).toLocaleString()} <span className="text-sm font-normal">kcal</span>
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-1 text-right">
            <span className="text-sm font-medium text-muted-foreground">Macros left</span>
            <span className="font-mono text-sm text-foreground">
              {`P ${Math.max(0, plan.protein.grams - consumed.protein)} · C ${Math.max(0, plan.carbs.grams - consumed.carbs)} · F ${Math.max(0, plan.fat.grams - consumed.fat)} g`}
            </span>
          </div>
        </div>
        {nextReminder && (
          <p role="status" className="border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
            Next reminder: <span className="font-medium text-foreground">{nextReminder.title}</span> · {nextReminder.when}
          </p>
        )}
      </section>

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
        <DailyNutritionProgress plan={plan} consumed={consumed} />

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
