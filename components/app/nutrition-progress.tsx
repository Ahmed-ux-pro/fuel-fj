'use client'

import type { Plan } from '@/lib/nutrition'
import type { Totals } from '@/lib/storage'
import type { WorkoutSummary } from '@/lib/training'
import { cn } from '@/lib/utils'

export function DailyNutritionProgress({ plan, consumed }: { plan: Plan; consumed: Totals }) {
  return (
    <section aria-labelledby="daily-nutrition-heading" className="flex min-w-0 flex-col gap-3 rounded-3xl bg-card p-3 ring-1 ring-border">
      <h2 id="daily-nutrition-heading" className="text-sm font-medium text-muted-foreground">Daily nutrition</h2>
      <div className="grid grid-cols-2 gap-3">
        <NutritionBar label="Calories" eaten={consumed.kcal} target={plan.target} unit="kcal" color="bg-primary" />
        <NutritionBar label="Protein" eaten={consumed.protein} target={plan.protein.grams} unit="g" color="bg-accent" />
        <NutritionBar label="Fat" eaten={consumed.fat} target={plan.fat.grams} unit="g" color="bg-foreground" />
        <NutritionBar label="Carbs" eaten={consumed.carbs} target={plan.carbs.grams} unit="g" color="bg-muted-foreground" />
      </div>
    </section>
  )
}

function NutritionBar({ label, eaten, target, unit, color }: {
  label: string
  eaten: number
  target: number
  unit: string
  color: string
}) {
  const pct = target > 0 ? Math.min(100, eaten / target * 100) : 0

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl bg-secondary/60 p-3" title={`${label}: ${eaten.toLocaleString()} of ${target.toLocaleString()} ${unit}`}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="truncate font-mono text-muted-foreground">{eaten.toLocaleString()} / {target.toLocaleString()} {unit}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-background" role="progressbar" aria-label={`${label} consumed`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(eaten, target)} aria-valuetext={`${eaten.toLocaleString()} of ${target.toLocaleString()} ${unit}`}>
        <div className={cn('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const RADIUS = 80
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function CalorieCard({
  plan,
  consumed,
  workoutSummary,
  creditPercent,
}: {
  plan: Plan
  consumed: Totals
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
        <h2 id="cal-heading" className="text-sm font-medium text-muted-foreground">Calories</h2>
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
      <div className="h-2.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label={`${label} eaten`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={eaten}>
        <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', barClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
