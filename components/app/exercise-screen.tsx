'use client'

import { useMemo, useState } from 'react'
import { Activity, CalendarDays, Clock3, Droplets, Flame, Medal, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { NumberField, Segmented } from '@/components/fitness/controls'
import { WeatherField } from '@/components/fitness/weather-field'
import { LB_PER_KG, type Climate, type Plan } from '@/lib/nutrition'
import type { ExerciseDefinition } from '@/lib/exercise-library'
import type { WorkoutDraft, WorkoutKind, WorkoutRoutine, WorkoutSession } from '@/lib/storage'
import { cloneWorkoutForRepeat, estimateActiveCalories, estimateWorkoutHydration, exerciseVolume, sessionReps, sessionVolume, summarizeWorkouts, workingSets } from '@/lib/training'
import type { Num, ProfileState, UpdateProfile } from './fuel-app'
import type { Tab } from './bottom-nav'
import { WorkoutBuilder } from './workout-builder'

const caloriesChartConfig = { volume: { label: 'Volume · kg', color: 'var(--chart-1)' } } satisfies ChartConfig
const cardioChartConfig = { distance: { label: 'Distance · km', color: 'var(--chart-2)' } } satisfies ChartConfig
const FILTER_TYPES: { value: 'all' | WorkoutKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
]

function localDateTime() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function draftFromSession(session: WorkoutSession, editing: boolean): WorkoutDraft {
  return {
    ...cloneWorkoutForRepeat(session),
    startedAt: localDateTime(),
    savedAt: new Date().toISOString(),
    editingWorkoutId: editing ? session.id : undefined,
  }
}

export function ExerciseScreen({
  profile,
  update,
  workouts,
  summary,
  plan,
  measuredAt,
  onNavigate,
  routines,
  customExercises,
  draft,
  onDraftChange,
  onSaveWorkout,
  onRemoveWorkout,
  onSaveRoutine,
  onRemoveRoutine,
  onSaveCustomExercise,
}: {
  profile: ProfileState
  update: UpdateProfile
  workouts: WorkoutSession[]
  summary: ReturnType<typeof summarizeWorkouts>
  plan: Plan
  measuredAt: string
  onNavigate: (tab: Tab) => void
  routines: WorkoutRoutine[]
  customExercises: ExerciseDefinition[]
  draft: WorkoutDraft | null
  onDraftChange: (draft: WorkoutDraft | null) => void
  onSaveWorkout: (workout: WorkoutSession) => void
  onRemoveWorkout: (id: string) => void
  onSaveRoutine: (routine: WorkoutRoutine) => void
  onRemoveRoutine: (id: string) => void
  onSaveCustomExercise: (exercise: ExerciseDefinition) => void
}) {
  const [historyType, setHistoryType] = useState<'all' | WorkoutKind>('all')
  const [historyRange, setHistoryRange] = useState('30')
  const [historySearch, setHistorySearch] = useState('')
  const [trendExerciseId, setTrendExerciseId] = useState('')
  const [cardioActivity, setCardioActivity] = useState('')
  const weightKg = typeof profile.weightKg === 'number' ? profile.weightKg : 75
  const creditedKcal = plan.workoutCreditKcal
  const baselineTarget = plan.baselineTarget
  const monthAgo = Date.now() - 30 * 86_400_000
  const monthSessions = workouts.filter((workout) => Date.parse(workout.loggedAt) >= monthAgo)
  const monthMinutes = monthSessions.reduce((sum, session) => sum + session.durationMin, 0)

  const strengthExercises = useMemo(() => {
    const byId = new Map<string, string>()
    for (const session of workouts.filter((item) => item.kind === 'strength')) {
      for (const exercise of session.exercises) byId.set(exercise.exerciseId, exercise.name)
    }
    return [...byId].map(([id, name]) => ({ id, name }))
  }, [workouts])

  const selectedExerciseId = trendExerciseId || strengthExercises[0]?.id || ''
  const strengthTrend = useMemo(() => workouts.filter((session) => session.kind === 'strength' && session.exercises.some((exercise) => exercise.exerciseId === selectedExerciseId))
    .slice().sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt)).slice(-8)
    .map((session) => ({
      date: new Date(session.loggedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      volume: Math.round(session.exercises.filter((exercise) => exercise.exerciseId === selectedExerciseId).reduce((sum, exercise) => sum + exerciseVolume(exercise), 0)),
    })), [workouts, selectedExerciseId])
  const cardioActivities = useMemo(() => [...new Set(workouts.flatMap((session) => session.kind === 'cardio' && (session.cardio?.distanceKm ?? 0) > 0 ? [session.cardio?.activity ?? 'other'] : []))], [workouts])
  const selectedCardioActivity = cardioActivity || cardioActivities[0] || ''
  const cardioTrend = useMemo(() => workouts.filter((session) => session.kind === 'cardio' && session.cardio?.activity === selectedCardioActivity && (session.cardio?.distanceKm ?? 0) > 0)
    .slice().sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt)).slice(-8)
    .map((session) => ({ date: new Date(session.loggedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), distance: session.cardio?.distanceKm ?? 0 })), [workouts, selectedCardioActivity])

  const visibleSessions = useMemo(() => {
    const cutoff = historyRange === 'all' ? 0 : Date.now() - Number(historyRange) * 86_400_000
    const query = historySearch.trim().toLowerCase()
    return workouts.filter((session) => Date.parse(session.loggedAt) >= cutoff)
      .filter((session) => historyType === 'all' || session.kind === historyType)
      .filter((session) => !query || `${session.title} ${session.exercises.map((exercise) => exercise.name).join(' ')} ${session.cardio?.activity ?? ''}`.toLowerCase().includes(query))
      .slice(0, 80)
  }, [workouts, historyRange, historySearch, historyType])

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground text-balance">Exercise</h1>
      </header>

      <WorkoutBuilder
        routines={routines}
        customExercises={customExercises}
        draft={draft}
        units={profile.units}
        weightKg={weightKg}
        onDraftChange={onDraftChange}
        onSaveWorkout={onSaveWorkout}
        onSaveRoutine={onSaveRoutine}
        onRemoveRoutine={onRemoveRoutine}
        onSaveCustomExercise={onSaveCustomExercise}
      />

      <section className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-border" aria-labelledby="today-training-heading">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="today-training-heading" className="text-sm font-medium text-muted-foreground">Today</h2>
            <p className="mt-1 text-sm font-semibold text-foreground">{summary.todayMinutes > 0 ? 'Workout logged' : 'No workout logged yet'}</p>
          </div>
          <Activity className="size-4 text-primary" aria-hidden="true" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <SummaryValue icon={Clock3} label="Training time" value={`${summary.todayMinutes} min`} />
          <SummaryValue icon={Flame} label="Estimated calories" value={`~${summary.todayFuelKcal} kcal`} />
        </div>
        <p className="text-xs text-muted-foreground">Food target {plan.target.toLocaleString()} kcal · {profile.workoutCreditPercent}% workout credit</p>
      </section>

      <section aria-labelledby="recent-sessions-heading" className="flex flex-col gap-2">
        <h2 id="recent-sessions-heading" className="text-sm font-semibold text-foreground">Recent sessions</h2>
        {workouts.slice(0, 3).length ? (
          <ul className="flex flex-col gap-2">
            {workouts.slice(0, 3).map((workout) => <li key={workout.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-3 py-2 ring-1 ring-border"><span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{workout.title}</span><span className="text-xs capitalize text-muted-foreground">{workout.kind} · {new Date(workout.loggedAt).toLocaleDateString()}</span></span><span className="shrink-0 font-mono text-xs text-muted-foreground">{workout.durationMin} min</span></li>)}
          </ul>
        ) : <p className="rounded-2xl bg-card p-3 text-sm text-muted-foreground ring-1 ring-border">No sessions yet.</p>}
      </section>
      <a href="#progress-details" className="min-h-11 self-start rounded-full bg-secondary px-4 py-3 text-sm font-medium text-foreground">View progress &amp; settings</a>
      <details id="progress-details" className="rounded-3xl bg-card p-4 ring-1 ring-border">
        <summary className="cursor-pointer text-sm font-semibold text-foreground">Progress &amp; settings</summary>
        <div className="mt-4 flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="training-progress-heading">
        <div className="flex items-center justify-between gap-3"><h2 id="training-progress-heading" className="text-sm font-medium text-muted-foreground">Training progress</h2><TrendingUp className="size-4 text-primary" aria-hidden="true" /></div>
        <div className="grid grid-cols-2 gap-3">
          <SummaryValue icon={Activity} label="Working sets · 7 days" value={`${summary.weekWorkingSets}`} />
          <SummaryValue icon={Flame} label="Strength volume · 7 days" value={`${Math.round(summary.weekVolumeKg).toLocaleString()} kg`} />
          <SummaryValue icon={Activity} label="Cardio distance · 7 days" value={`${summary.weekCardioKm.toFixed(1)} km`} />
          <SummaryValue icon={CalendarDays} label="Training · 30 days" value={`${monthSessions.length} · ${monthMinutes} min`} />
        </div>
        {summary.weekSessionChange !== null && <p className="text-xs text-muted-foreground">{summary.weekSessionChange === 0 ? 'Same number of workouts as the previous 7 days.' : `${Math.abs(summary.weekSessionChange)} ${summary.weekSessionChange > 0 ? 'more' : 'fewer'} workouts than the previous 7 days.`}</p>}
        {summary.personalRecords.length > 0 ? (
          <div className="flex flex-col gap-2" aria-label="Recent personal records">
            {summary.personalRecords.slice(0, 3).map((record) => <p key={record.exerciseId} className="flex items-center gap-2 rounded-xl bg-secondary p-3 text-sm text-foreground"><Medal className="size-4 shrink-0 text-accent" aria-hidden="true" /><span><strong>{record.exerciseName}</strong> · new best working weight {record.bestWeightKg} kg</span></p>)}
          </div>
        ) : <p className="text-xs leading-relaxed text-muted-foreground">Log the same exercise in a later session to see real comparisons and personal records here.</p>}
        {summary.exerciseInsights.filter((insight) => insight.volumeChangePct !== undefined).map((insight) => <p key={`change-${insight.exerciseId}`} className="rounded-xl bg-secondary p-3 text-xs leading-relaxed text-foreground">{insight.exerciseName} volume {insight.volumeChangePct! >= 0 ? 'increased' : 'decreased'} by {Math.abs(insight.volumeChangePct!)}% vs your previous comparable session.</p>)}
        {summary.exerciseInsights.filter((insight) => insight.repsChange !== undefined || insight.weightChangeKg !== undefined).map((insight) => <p key={`lift-${insight.exerciseId}`} className="rounded-xl bg-secondary p-3 text-xs leading-relaxed text-foreground">{insight.exerciseName}: {insight.repsChange === undefined ? '' : `${insight.repsChange >= 0 ? '+' : ''}${insight.repsChange} reps`}{insight.repsChange !== undefined && insight.weightChangeKg !== undefined ? ' · ' : ''}{insight.weightChangeKg === undefined ? '' : `${insight.weightChangeKg >= 0 ? '+' : ''}${insight.weightChangeKg} kg best working weight`} vs previous session.</p>)}
        {summary.cardioComparisons.map((insight) => <p key={`cardio-${insight.activity}`} className="rounded-xl bg-secondary p-3 text-xs leading-relaxed text-foreground">{insight.activity}: distance {insight.distanceChangePct >= 0 ? 'increased' : 'decreased'} {Math.abs(insight.distanceChangePct)}%; {insight.paceImproved ? 'pace improved' : 'pace changed'} {Math.abs(insight.paceChangePct)}% to {insight.currentPace} {insight.paceUnit} vs your previous session.</p>)}
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="progress-charts-heading">
        <div className="flex flex-col gap-1"><h2 id="progress-charts-heading" className="text-sm font-medium text-muted-foreground">Progress over time</h2><p className="text-xs leading-relaxed text-muted-foreground">Only logged sessions are plotted. No estimates are filled in for missing data.</p></div>
        {strengthExercises.length > 0 ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="trend-exercise" className="text-xs font-medium text-foreground">Strength · working volume</label>
            <select id="trend-exercise" value={selectedExerciseId} onChange={(event) => setTrendExerciseId(event.target.value)} className="min-h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground">{strengthExercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}</select>
            {strengthTrend.length >= 2 ? <ChartContainer config={caloriesChartConfig} className="h-48 w-full" aria-label={`Volume progression for ${strengthExercises.find((exercise) => exercise.id === selectedExerciseId)?.name}`}>
              <BarChart accessibilityLayer data={strengthTrend} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}><CartesianGrid vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} /><YAxis tickLine={false} axisLine={false} width={42} /><ChartTooltip content={<ChartTooltipContent />} /><Bar dataKey="volume" fill="var(--color-volume)" radius={4} /></BarChart>
            </ChartContainer> : <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">Log this exercise in at least two sessions to see a trend.</p>}
          </div>
        ) : <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">Strength charts appear after you log a strength exercise.</p>}
        {cardioActivities.length > 0 ? <div className="flex flex-col gap-2">
          <label htmlFor="cardio-activity" className="text-xs font-medium text-foreground">Cardio distance · activity</label>
          <select id="cardio-activity" value={selectedCardioActivity} onChange={(event) => setCardioActivity(event.target.value)} className="min-h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground">{cardioActivities.map((activity) => <option key={activity} value={activity}>{activity[0].toUpperCase() + activity.slice(1)}</option>)}</select>
          {cardioTrend.length >= 2 ? <ChartContainer config={cardioChartConfig} className="h-48 w-full" aria-label={`${selectedCardioActivity} distance over recent sessions`}><BarChart accessibilityLayer data={cardioTrend} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}><CartesianGrid vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} /><YAxis tickLine={false} axisLine={false} width={42} /><ChartTooltip content={<ChartTooltipContent />} /><Bar dataKey="distance" fill="var(--color-distance)" radius={4} /></BarChart></ChartContainer> : <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">Log another {selectedCardioActivity} session with distance to see its trend.</p>}
        </div> : <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">Log at least two cardio sessions with distance to see cardio progression.</p>}
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="fuel-adjustment-heading">
        <div className="flex flex-col gap-1"><h2 id="fuel-adjustment-heading" className="text-sm font-medium text-muted-foreground">Fuel adjustment</h2><p className="text-xs leading-relaxed text-muted-foreground">Workout energy is an estimate. Choose how much, if any, becomes extra food allowance.</p></div>
        <label className="flex flex-col gap-2 text-sm font-medium text-foreground">Credit of estimated workout calories <select value={profile.workoutCreditPercent} onChange={(event) => update('workoutCreditPercent', Number(event.target.value))} className="min-h-11 rounded-xl border border-input bg-background px-3 text-base">{[0, 25, 50, 75].map((percent) => <option key={percent} value={percent}>{percent}%</option>)}</select></label>
        <p className="text-xs leading-relaxed text-muted-foreground">Today&apos;s estimate adds {creditedKcal.toLocaleString()} kcal to the baseline target. The default is 50%; set 0% to keep your target unchanged. Your profile activity level describes usual movement outside workouts logged here.</p>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="body-weather-heading">
        <div className="flex items-center justify-between gap-3"><h2 id="body-weather-heading" className="text-sm font-medium text-muted-foreground">Body &amp; weather</h2><button type="button" onClick={() => onNavigate('profile')} className="text-xs font-medium text-primary">Edit profile</button></div>
        <p className="text-sm text-foreground">{typeof profile.weightKg === 'number' ? `${profile.units === 'imperial' ? Math.round(profile.weightKg * LB_PER_KG * 10) / 10 : profile.weightKg} ${profile.units === 'imperial' ? 'lb' : 'kg'}` : 'Add your weight'} · updated {measuredAt ? new Date(measuredAt).toLocaleDateString() : 'not recorded'}</p>
        <WeatherField climate={profile.climate} humid={profile.humid} onClimateChange={(value: Climate) => update('climate', value)} onHumidChange={(value) => update('humid', value)} />
        <p className="text-xs leading-relaxed text-muted-foreground">Water goal separates a body-size baseline, estimated workout fluid, and selected weather adjustment. Total estimate is capped at 5 L/day; drink to thirst and follow medical advice where applicable.</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-secondary p-3 text-sm text-foreground"><input type="checkbox" checked={!!profile.creatine} onChange={(event) => update('creatine', event.target.checked)} className="mt-0.5 size-4 accent-primary" /><span><span className="font-medium">I take creatine</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Preference only; creatine does not automatically add calories or water.</span></span></label>
        <NumberField label="Extra daily fuel from another supplement plan" unit="kcal" value={profile.supplementFuelKcal ?? 0} onChange={(value: Num) => update('supplementFuelKcal', value === '' ? '' : Math.min(1000, Math.max(0, value)))} min={0} max={1000} step={25} />
      </section>

        </div>
      </details>
      <details className="rounded-3xl bg-card p-4 ring-1 ring-border">
        <summary className="cursor-pointer text-sm font-semibold text-foreground">Workout history · {workouts.length} saved</summary>
        <div className="mt-4 flex flex-col gap-3" aria-labelledby="workout-history-heading">
        <h2 id="workout-history-heading" className="sr-only">Workout history</h2>
        {workouts.length > 0 && <div className="flex flex-col gap-2 rounded-2xl bg-card p-3 ring-1 ring-border">
          <label className="flex flex-col gap-1 text-xs font-medium text-foreground">Search workouts or exercises<input value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="e.g. bench press" className="min-h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
          <div className="grid grid-cols-2 gap-2"><label className="flex flex-col gap-1 text-xs font-medium text-foreground">Type<select value={historyType} onChange={(event) => setHistoryType(event.target.value as 'all' | WorkoutKind)} className="min-h-10 rounded-xl border border-input bg-background px-2 text-sm">{FILTER_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="flex flex-col gap-1 text-xs font-medium text-foreground">Date range<select value={historyRange} onChange={(event) => setHistoryRange(event.target.value)} className="min-h-10 rounded-xl border border-input bg-background px-2 text-sm"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="all">All time</option></select></label></div>
        </div>}
        {visibleSessions.length > 0 ? <ul className="flex flex-col gap-3">{visibleSessions.map((workout) => <WorkoutHistoryItem key={workout.id} workout={workout} weightKg={weightKg} units={profile.units} onEdit={() => onDraftChange(draftFromSession(workout, true))} onRepeat={() => onDraftChange(draftFromSession(workout, false))} onRemove={() => onRemoveWorkout(workout.id)} />)}</ul> : <p className="rounded-2xl bg-card p-4 text-sm leading-relaxed text-muted-foreground ring-1 ring-border">{workouts.length ? 'No workouts match these filters.' : 'Your sessions will appear here after your first workout. You can edit or repeat each one.'}</p>}
        </div>
      </details>
      <p className="text-xs leading-relaxed text-muted-foreground">All workout, profile and hydration records stay on this device. Estimates are for general wellness and are not medical advice.</p>
    </div>
  )
}

function WorkoutHistoryItem({ workout, weightKg, units, onEdit, onRepeat, onRemove }: {
  workout: WorkoutSession
  weightKg: number
  units: 'metric' | 'imperial'
  onEdit: () => void
  onRepeat: () => void
  onRemove: () => void
}) {
  const calories = estimateActiveCalories(workout, weightKg)
  const volume = sessionVolume(workout)
  const volumeUnit = units === 'imperial' ? 'kg' : 'kg'
  return <li className="rounded-3xl bg-card p-4 ring-1 ring-border">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-base font-semibold text-foreground">{workout.title}</h3><p className="mt-1 text-xs text-muted-foreground">{new Date(workout.loggedAt).toLocaleString()} · {workout.durationMin} min · RPE {workout.effort}</p></div><span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium capitalize text-foreground">{workout.kind}</span></div>
    {workout.kind === 'strength' ? <div className="mt-3 flex flex-col gap-2"><p className="font-mono text-xs text-muted-foreground">{workingSets(workout)} working sets · {sessionReps(workout)} reps · {Math.round(volume).toLocaleString()} {volumeUnit}·reps · ~{calories} active kcal</p><ul className="flex flex-col gap-1">{workout.exercises.map((exercise) => <li key={exercise.id} className="flex justify-between gap-2 text-xs"><span className="truncate text-foreground">{exercise.name}</span><span className="shrink-0 text-muted-foreground">{exercise.sets.filter((set) => set.kind === 'working').length} sets · {Math.round(exerciseVolume(exercise)).toLocaleString()} kg</span></li>)}</ul></div> : workout.kind === 'cardio' ? <p className="mt-3 text-xs text-muted-foreground">{workout.cardio?.activity ?? 'Cardio'} · {workout.cardio?.distanceKm ? `${workout.cardio.distanceKm} km · ` : ''}~{calories} active kcal{workout.cardio?.heartRate ? ` · ${workout.cardio.heartRate} bpm` : ''}</p> : <p className="mt-3 text-xs text-muted-foreground">{workout.mobilityActivity || 'Mobility'} · ~{calories} active kcal</p>}
    {workout.notes && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{workout.notes}</p>}
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={onEdit} className="min-h-10 rounded-full bg-secondary px-4 text-xs font-medium text-foreground">Edit</button><button type="button" onClick={onRepeat} className="min-h-10 rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground">Repeat</button><button type="button" onClick={onRemove} className="min-h-10 rounded-full px-3 text-xs font-medium text-destructive">Delete</button></div>
  </li>
}

function SummaryValue({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) {
  return <div className="flex min-w-0 flex-col gap-2 rounded-2xl bg-secondary p-3"><span className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-3.5" aria-hidden="true" />{label}</span><span className="truncate font-mono text-base font-medium text-foreground">{value}</span></div>
}
