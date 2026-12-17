'use client'

import Image from 'next/image'
import { Camera, Check, Clock, Trash2, UtensilsCrossed } from 'lucide-react'
import type { MealId, MealTarget, Plan } from '@/lib/nutrition'
import type { CustomMeal } from '@/lib/storage'
import { cn } from '@/lib/utils'
import { WaterGlass } from './water-glass'

export function MealsScreen({
  meals,
  eaten,
  custom,
  onToggleMeal,
  onAddMeal,
  onRemoveCustom,
  water,
  waterMl,
  onWaterChange,
}: {
  meals: MealTarget[]
  eaten: Partial<Record<MealId, boolean>>
  custom: CustomMeal[]
  onToggleMeal: (id: MealId) => void
  onAddMeal: (slot?: MealId) => void
  onRemoveCustom: (id: string) => void
  water: Plan['water']
  waterMl: number
  onWaterChange: (ml: number) => void
}) {
  const loggedSlots = new Set(custom.map((meal) => meal.slot))
  const plannedMeals = meals.filter((meal) => !loggedSlots.has(meal.id))
  const doneCount = meals.filter((meal) => eaten[meal.id] || loggedSlots.has(meal.id)).length

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Fuel</h1>
        <p className="leading-relaxed text-muted-foreground text-pretty">
          Water and meals for today. {doneCount} of {meals.length} meal slots logged.
        </p>
      </header>

      <WaterGlass water={water} drankMl={waterMl} onChange={onWaterChange} />

      {custom.length > 0 && (
        <section aria-labelledby="logged-heading" className="flex flex-col gap-2">
          <h2 id="logged-heading" className="text-sm font-medium text-muted-foreground">Logged meals</h2>
          <ul className="flex flex-col gap-2">
            {custom.map((meal) => (
              <li key={meal.id} className="flex items-center gap-2.5 rounded-2xl bg-card p-2.5 ring-1 ring-border">
                <CustomThumb meal={meal} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="truncate text-sm font-medium text-foreground">{meal.name}</p>
                  <p className="text-xs text-muted-foreground">{meal.slot} · {meal.kcal} kcal</p>
                </div>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-label="Logged">
                  <Check className="size-4" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveCustom(meal.id)}
                  aria-label={`Delete ${meal.name}`}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="plan-heading" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 id="plan-heading" className="text-sm font-medium text-muted-foreground">Suggested meals</h2>
          <span className="text-xs text-muted-foreground">Tap check to log</span>
        </div>
        {plannedMeals.length ? (
          <ul className="flex flex-col gap-2">
            {plannedMeals.map((meal) => {
              const done = !!eaten[meal.id]
              return (
                <li key={meal.id} className="flex items-center gap-2 rounded-2xl bg-card p-2 ring-1 ring-border">
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-secondary">
                    <Image src={meal.image || '/placeholder.svg'} alt="" fill sizes="44px" className="object-cover" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1 text-sm font-medium text-foreground">
                      <Clock className="size-3 text-muted-foreground" aria-hidden="true" />
                      {meal.name}
                    </span>
                    <span className="text-xs text-muted-foreground">{meal.time} · {meal.kcal} kcal</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddMeal(meal.id)}
                    aria-label={`Log your ${meal.name.toLowerCase()} with a photo or manually`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-muted"
                  >
                    <Camera className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMeal(meal.id)}
                    aria-pressed={done}
                    aria-label={done ? `Undo ${meal.name} as eaten` : `Mark ${meal.name} as eaten`}
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-full transition-colors',
                      done ? 'bg-primary text-primary-foreground' : 'ring-1 ring-inset ring-border text-muted-foreground hover:bg-secondary',
                    )}
                  >
                    <Check className="size-4" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">You logged each meal slot with your own food.</p>
        )}
      </section>
    </div>
  )
}

export function CustomThumb({ meal, size = 'size-11' }: { meal: CustomMeal; size?: string }) {
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary', size)}>
      {meal.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- photo is a local data URL
        <img src={meal.photo} alt="" className="size-full object-cover" />
      ) : (
        <UtensilsCrossed className="size-4 text-muted-foreground" aria-hidden="true" />
      )}
    </span>
  )
}
