'use client'

import Image from 'next/image'
import { Camera, Check, Clock, Trash2, UtensilsCrossed } from 'lucide-react'
import type { MealId, MealTarget, Plan } from '@/lib/nutrition'
import type { CustomMeal, WaterIntakeEntry } from '@/lib/storage'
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
  waterEntries,
  waterHistory,
  onAddWater,
  onUpdateWater,
  onRemoveWater,
}: {
  meals: MealTarget[]
  eaten: Partial<Record<MealId, boolean>>
  custom: CustomMeal[]
  onToggleMeal: (id: MealId) => void
  onAddMeal: (slot?: MealId) => void
  onRemoveCustom: (id: string) => void
  water: Plan['water']
  waterMl: number
  waterEntries: WaterIntakeEntry[]
  waterHistory: { date: string; consumedMl: number; targetMl: number }[]
  onAddWater: (amountMl: number) => void
  onUpdateWater: (id: string, amountMl: number) => void
  onRemoveWater: (id: string) => void
}) {
  const customBySlot = new Map(custom.map((meal) => [meal.slot, meal]))
  const doneCount = meals.filter((meal) => eaten[meal.id] || customBySlot.has(meal.id)).length

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Fuel</h1>
        <p className="leading-relaxed text-muted-foreground text-pretty">
          Water and meals for today. {doneCount} of {meals.length} meal slots logged.
        </p>
      </header>

      <WaterGlass water={water} drankMl={waterMl} entries={waterEntries} history={waterHistory} onAdd={onAddWater} onUpdate={onUpdateWater} onRemove={onRemoveWater} />

      <section aria-labelledby="plan-heading" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 id="plan-heading" className="text-sm font-medium text-muted-foreground">Meals</h2>
          <span className="text-xs text-muted-foreground">Your meal replaces its suggestion</span>
        </div>
        <ul className="flex flex-col gap-2">
          {meals.map((meal) => {
            const logged = customBySlot.get(meal.id)
            const done = !!eaten[meal.id] || !!logged
            return (
              <li key={meal.id} className="flex items-center gap-2 rounded-2xl bg-card p-2 ring-1 ring-border">
                {logged ? (
                  <CustomThumb meal={logged} />
                ) : (
                  <picture className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-secondary">
                    <source
                      type="image/webp"
                      srcSet={`${meal.imageSmall} 480w, ${meal.image} 960w`}
                      sizes="44px"
                    />
                    <Image src={meal.image || '/placeholder.svg'} alt="" fill sizes="44px" className="object-cover" />
                  </picture>
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1 text-sm font-medium text-foreground">
                    {!logged && <Clock className="size-3 text-muted-foreground" aria-hidden="true" />}
                    <span className="truncate">{logged ? logged.name : meal.name}</span>
                  </span>
                  <span className="text-xs capitalize text-muted-foreground">
                    {meal.time} · {logged ? logged.kcal : meal.kcal} kcal{logged ? ' · your meal' : ''}
                  </span>
                </div>
                {logged ? (
                  <button
                    type="button"
                    onClick={() => onRemoveCustom(logged.id)}
                    aria-label={`Remove ${logged.name} and restore suggested ${meal.name}`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onAddMeal(meal.id)}
                      aria-label={`Replace suggested ${meal.name} with your meal`}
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
                  </>
                )}
              </li>
            )
          })}
        </ul>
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
