import { ACTIVITY_LEVELS, CLIMATES, GOALS, type Plan } from '@/lib/nutrition'
import type { ProfileState } from './fuel-app'

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

export function ScienceScreen({ plan, profile }: { plan: Plan; profile: ProfileState }) {
  const w = profile.weightKg as number
  const h = profile.heightCm as number
  const a = profile.age as number
  const activity = ACTIVITY_LEVELS[profile.activity]
  const goal = GOALS[profile.goal]
  const proteinPerKg = activity.proteinPerKg + (profile.goal === 'lose' ? 0.2 : 0)
  const baselineTarget = plan.baselineTarget
  const workoutCredit = plan.workoutCreditKcal

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">How it works</h1>
        <p className="leading-relaxed text-muted-foreground text-pretty">
          Every number in the app, worked through with your measurements.
        </p>
      </header>

      <Step
        title="1. Resting energy (BMR)"
        source="Mifflin-St Jeor equation (1990), the most accurate standard formula for healthy adults."
        formula={`10 × ${w} kg + 6.25 × ${h} cm − 5 × ${a} yrs ${profile.sex === 'male' ? '+ 5' : '− 161'}`}
        result={`${fmt(plan.bmr)} kcal`}
      />
      <Step
        title="2. Daily burn (TDEE)"
        source={`BMR × activity factor. "${activity.label}" = ×${activity.multiplier} (Harris-Benedict / FAO activity factors).`}
        formula={`${fmt(plan.bmr)} × ${activity.multiplier}`}
        result={`${fmt(plan.maintenance)} kcal to maintain`}
      />
      <Step
        title="3. Your goal"
        source="Your baseline includes the goal adjustment and optional supplement fuel. The selected percentage of estimated logged-workout calories is added afterward; the baseline is floored at 1,500 kcal (men) / 1,200 kcal (women)."
        formula={`${fmt(plan.maintenance)} ${goal.calorieDelta >= 0 ? '+' : '−'} ${Math.abs(goal.calorieDelta)} + ${fmt(typeof profile.supplementFuelKcal === 'number' ? profile.supplementFuelKcal : 0)} supplement + ${fmt(workoutCredit)} workout credit (${profile.workoutCreditPercent}%)`}
        result={`${fmt(plan.target)} kcal target`}
      />
      <Step
        title="4. Protein"
        source="1.2–2.0 g per kg body weight depending on activity (International Society of Sports Nutrition). +0.2 g/kg while losing weight to protect muscle. 4 kcal per gram."
        formula={`${w} kg × ${proteinPerKg.toFixed(1)} g`}
        result={`${plan.protein.grams} g`}
      />
      <Step
        title="5. Fat"
        source="28% of calories, inside the 20–35% range from the Dietary Guidelines. 9 kcal per gram."
        formula={`${fmt(plan.target)} × 0.28 ÷ 9`}
        result={`${plan.fat.grams} g`}
      />
      <Step
        title="6. Carbs"
        source="All remaining calories, which fuel training and the brain. 4 kcal per gram."
        formula={`(${fmt(plan.target)} − ${fmt(plan.protein.kcal)} − ${fmt(plan.fat.kcal)}) ÷ 4`}
        result={`${plan.carbs.grams} g`}
      />
      <Step
        title="7. Fiber"
        source="14 g per 1,000 kcal (Dietary Guidelines for Americans)."
        formula={`${fmt(plan.target)} ÷ 1000 × 14`}
        result={`${plan.fiberGrams} g`}
      />
      <Step
        title="8. Water"
        source="A configurable body-size baseline, an estimated fluid adjustment for logged workout duration and effort, and selected weather/humidity adjustments. The combined daily estimate is capped at 5 L; it is not a measurement or medical instruction."
        formula={`${fmt(plan.water.baseMl)} baseline + ${fmt(plan.water.exerciseMl)} workout estimate + ${fmt(plan.water.weatherMl)} weather (${CLIMATES[profile.climate].label})`}
        result={`${(plan.water.totalMl / 1000).toFixed(1)} L ≈ ${plan.water.glasses} glasses`}
      />

      <p className="rounded-2xl bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground">
        These are research-based estimates, not medical advice. Real needs vary by about ±10%. Track your weight for 2–3 weeks
        and adjust. If you are pregnant, have kidney or heart conditions, or have a medical diet, ask a doctor or dietitian.
      </p>
    </div>
  )
}

function Step({ title, source, formula, result }: { title: string; source: string; formula: string; result: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-card p-5 ring-1 ring-border">
      <h2 className="font-semibold text-foreground">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{source}</p>
      <div className="flex flex-col gap-1 rounded-2xl bg-secondary p-3 font-mono text-sm">
        <span className="text-muted-foreground break-words">{formula}</span>
        <span className="font-semibold text-foreground">{`= ${result}`}</span>
      </div>
    </section>
  )
}
