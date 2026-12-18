'use client'

import { useState } from 'react'
import { Activity, CalendarDays, ChevronRight, Clock3, Droplets, Flame, Plus, Trash2 } from 'lucide-react'
import { NumberField, Segmented } from '@/components/fitness/controls'
import { WeatherField } from '@/components/fitness/weather-field'
import { LB_PER_KG, type Climate, type Plan } from '@/lib/nutrition'
import type { WorkoutSession, WorkoutKind } from '@/lib/storage'
import type { WorkoutSummary } from '@/lib/training'
import type { Num, ProfileState, UpdateProfile } from './fuel-app'
import type { Tab } from './bottom-nav'

const WORKOUT_TYPES: { value: WorkoutKind; label: string }[] = [
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
]

export function ExerciseScreen({
  profile,
  update,
  workouts,
  summary,
  plan,
  measuredAt,
  onNavigate,
  onAddWorkout,
  onRemoveWorkout,
}: {
  profile: ProfileState
  update: UpdateProfile
  workouts: WorkoutSession[]
  summary: WorkoutSummary
  plan: Plan
  measuredAt: string
  onNavigate: (tab: Tab) => void
  onAddWorkout: (workout: WorkoutSession) => void
  onRemoveWorkout: (id: string) => void
}) {
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<WorkoutKind>('strength')
  const [duration, setDuration] = useState<Num>(45)
  const [sets, setSets] = useState<Num>(3)
  const [reps, setReps] = useState<Num>(10)
  const [load, setLoad] = useState<Num>('')
  const [effort, setEffort] = useState<Num>(6)
  const [formError, setFormError] = useState('')
  const weightKg = typeof profile.weightKg === 'number' ? profile.weightKg : 75
  const loadDisplay: Num = load === '' ? '' : profile.units === 'imperial' ? Math.round(load * LB_PER_KG * 10) / 10 : load
  const currentWeight = typeof profile.weightKg === 'number'
    ? `${profile.units === 'imperial' ? Math.round(profile.weightKg * LB_PER_KG * 10) / 10 : profile.weightKg} ${profile.units === 'imperial' ? 'lb' : 'kg'}`
    : 'Add your weight'
  const recentWorkouts = workouts.slice(0, 12)

  function saveWorkout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const minutes = typeof duration === 'number' ? duration : 0
    const effortValue = typeof effort === 'number' ? effort : 0
    const setCount = kind === 'strength' && typeof sets === 'number' ? sets : 0
    const repCount = kind === 'strength' && typeof reps === 'number' ? reps : 0
    const loadKg = kind === 'strength' && typeof load === 'number'
      ? profile.units === 'imperial' ? load / LB_PER_KG : load
      : 0
    if (minutes < 1 || minutes > 600) return setFormError('Enter a workout duration from 1 to 600 minutes.')
    if (effortValue < 1 || effortValue > 10) return setFormError('Rate effort from 1 to 10.')
    if (kind === 'strength' && (setCount < 1 || setCount > 100 || repCount < 1 || repCount > 500)) {
      return setFormError('Strength workouts need at least 1 set and 1 rep.')
    }
    if (loadKg < 0 || loadKg > 1000) return setFormError('Enter a load from 0 to 1,000 kg.')
    onAddWorkout({
      id: crypto.randomUUID(),
      title: title.trim().slice(0, 60) || `${kind[0].toUpperCase()}${kind.slice(1)} session`,
      kind,
      durationMin: Math.round(minutes),
      sets: Math.round(setCount),
      reps: Math.round(repCount),
      loadKg: Math.max(0, Math.round(loadKg * 10) / 10),
      effort: Math.round(effortValue),
      loggedAt: new Date().toISOString(),
    })
    setTitle('')
    setFormError('')
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Training &amp; recovery</p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground text-balance">Exercise</h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">Log sessions. Fuel and hydration estimates adapt to your training, body measurements and local weather.</p>
      </header>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="training-summary-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="training-summary-heading" className="text-sm font-medium text-muted-foreground">Today&apos;s training signal</h2>
          <Activity className="size-4 text-primary" aria-hidden="true" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SummaryValue icon={Clock3} label="Logged" value={`${summary.todayMinutes} min`} />
          <SummaryValue icon={Flame} label="Meal target" value={`${plan.target.toLocaleString()} kcal`} />
          <SummaryValue icon={Droplets} label="Water target" value={`${(plan.water.totalMl / 1000).toFixed(1)} L`} />
          <SummaryValue icon={Flame} label="Workout fuel added" value={`+${summary.todayFuelKcal} kcal`} />
          <SummaryValue icon={Activity} label="7-day sessions" value={`${summary.weekSessionCount}`} />
          <SummaryValue icon={Activity} label="Strength density" value={`${summary.todayDensity || summary.recentDensity} kg·reps/min`} />
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {summary.recentDensity > 0
            ? `Density is compared with your recent ${summary.recentDensity} kg·reps/min baseline to tune today’s estimates.`
            : 'As you log strength sessions, Fuel builds a personal density baseline for future estimates.'}
        </p>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="log-workout-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="log-workout-heading" className="text-sm font-medium text-muted-foreground">Log a workout</h2>
          <Plus className="size-4 text-primary" aria-hidden="true" />
        </div>
        <form onSubmit={saveWorkout} onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault()
        }} className="flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium text-foreground">
            Workout name <span className="sr-only">(optional)</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={60} placeholder="e.g. Upper body" className="rounded-lg border border-input bg-card px-3 py-2.5 text-base font-normal text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring" />
          </label>
          <Segmented legend="Workout type" name="workout-kind" value={kind} onChange={setKind} options={WORKOUT_TYPES} />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Duration" unit="min" value={duration} onChange={setDuration} min={1} max={600} />
            <NumberField label="Effort" unit="/ 10" value={effort} onChange={setEffort} min={1} max={10} />
          </div>
          {kind === 'strength' && (
            <div className="grid grid-cols-3 gap-3">
              <NumberField label="Sets" value={sets} onChange={setSets} min={1} max={100} />
              <NumberField label="Reps" value={reps} onChange={setReps} min={1} max={500} />
              <NumberField label="Load" unit={profile.units === 'imperial' ? 'lb' : 'kg'} value={loadDisplay} onChange={(value) => setLoad(value === '' ? '' : profile.units === 'imperial' ? value / LB_PER_KG : value)} min={0} max={1000} step={0.5} />
            </div>
          )}
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          <button type="submit" className="h-11 rounded-full bg-primary font-medium text-primary-foreground transition-transform active:scale-[0.98]">Add session</button>
        </form>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="body-weather-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="body-weather-heading" className="text-sm font-medium text-muted-foreground">Body &amp; weather inputs</h2>
          <button type="button" onClick={() => onNavigate('profile')} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-primary hover:bg-secondary" aria-label="Edit body measurements in Profile">
            Edit measurements <ChevronRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary p-3">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-foreground">{currentWeight}</span>
            <span className="text-xs text-muted-foreground">Body measurement · {measuredAt ? new Date(measuredAt).toLocaleDateString() : 'not recorded'}</span>
          </div>
          <span className="rounded-full bg-card px-3 py-1 font-mono text-xs text-foreground">BMI {Number.isFinite(Number(profile.weightKg)) ? (weightKg / ((Number(profile.heightCm) / 100) ** 2)).toFixed(1) : '—'}</span>
        </div>
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground"><Droplets className="size-4 text-primary" aria-hidden="true" /> Weather adjusts the water estimate</p>
          <WeatherField climate={profile.climate} humid={profile.humid} onClimateChange={(value: Climate) => update('climate', value)} onHumidChange={(value) => update('humid', value)} />
          <p className="text-xs leading-relaxed text-muted-foreground">Current estimate: {Math.round((summary.todayMinutes || (typeof profile.exerciseMinutes === 'number' ? profile.exerciseMinutes : 0)) / 30 * 350 * summary.intensityFactor)} ml from exercise, plus your body-size and weather adjustments.</p>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="supplements-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="supplements-heading" className="text-sm font-medium text-muted-foreground">Supplements &amp; extra fuel</h2>
          <Flame className="size-4 text-accent" aria-hidden="true" />
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-secondary p-3 text-sm text-foreground">
          <input type="checkbox" checked={!!profile.creatine} onChange={(event) => update('creatine', event.target.checked)} className="mt-0.5 size-4 accent-primary" />
          <span className="flex flex-col gap-1"><span className="font-medium">I take creatine</span><span className="text-xs leading-relaxed text-muted-foreground">Tracked as a preference. Creatine alone doesn&apos;t add calories or automatically change the water target.</span></span>
        </label>
        <NumberField label="Extra daily fuel from another supplement plan" unit="kcal" value={profile.supplementFuelKcal ?? 0} onChange={(value) => update('supplementFuelKcal', value === '' ? '' : Math.min(1000, Math.max(0, value)))} min={0} max={1000} step={25} />
        <p className="text-xs leading-relaxed text-muted-foreground">Set this only when your supplement plan calls for additional fuel. If a product has calories, log its label values as a meal instead. This adjustment is included in your meal targets.</p>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-secondary p-4" aria-label="Estimate guidance">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground"><CalendarDays className="size-4 text-primary" aria-hidden="true" /> How estimates adapt</div>
        <p className="text-xs leading-relaxed text-muted-foreground">Today&apos;s logged minutes and effort shape workout fuel and water. Strength density is compared with your recent sessions; current weight and selected local weather are included. Keep Profile activity set to your usual movement outside workouts logged here to reduce double-counting.</p>
        <p className="text-xs leading-relaxed text-muted-foreground">These are general wellness estimates, not medical advice. Follow your clinician&apos;s guidance for health conditions or supplement plans.</p>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="recent-workouts-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="recent-workouts-heading" className="text-sm font-medium text-muted-foreground">Recent sessions</h2>
          <span className="text-xs text-muted-foreground">Last 12</span>
        </div>
        {recentWorkouts.length ? (
          <ul className="flex flex-col gap-2">
            {recentWorkouts.map((workout) => (
              <li key={workout.id} className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-border">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"><Activity className="size-4" aria-hidden="true" /></span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-sm font-medium text-foreground">{workout.title}</span>
                  <span className="text-xs text-muted-foreground">{`${workout.durationMin} min · ${workout.kind} · effort ${workout.effort}/10`}</span>
                  <span className="text-xs text-muted-foreground">{new Date(workout.loggedAt).toLocaleDateString()} {workout.kind === 'strength' ? `· ${Math.round(workout.sets * workout.reps * workout.loadKg / Math.max(1, workout.durationMin) * 10) / 10} kg·reps/min` : ''}</span>
                </div>
                <button type="button" onClick={() => onRemoveWorkout(workout.id)} aria-label={`Remove ${workout.title}`} className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive focus-visible:outline-2 focus-visible:outline-primary"><Trash2 className="size-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-card p-4 text-sm leading-relaxed text-muted-foreground ring-1 ring-border">No workouts logged yet. Add your first session to start building a personal training-density baseline.</p>
        )}
      </section>
    </div>
  )
}

function SummaryValue({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-2xl bg-secondary p-3">
      <span className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-3.5" aria-hidden="true" />{label}</span>
      <span className="truncate font-mono text-base font-medium text-foreground">{value}</span>
    </div>
  )
}
