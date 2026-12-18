'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from 'lucide-react'
import { EXERCISE_LIBRARY, toWorkoutExercise, type ExerciseDefinition } from '@/lib/exercise-library'
import { LB_PER_KG } from '@/lib/nutrition'
import type { ExerciseSet, WorkoutDraft, WorkoutExercise, WorkoutKind, WorkoutRoutine, WorkoutSession } from '@/lib/storage'
import { cloneWorkoutForRepeat, estimateActiveCalories, estimateWorkoutHydration, sessionVolume, workingSets } from '@/lib/training'
import { Segmented } from '@/components/fitness/controls'

type DraftValue = Omit<WorkoutSession, 'id' | 'loggedAt'> & { startedAt: string; savedAt: string; editingWorkoutId?: string }

const KIND_OPTIONS = [
  { value: 'strength' as const, label: 'Strength' },
  { value: 'cardio' as const, label: 'Cardio' },
  { value: 'mobility' as const, label: 'Mobility' },
]
const CARDIO_OPTIONS = ['running', 'walking', 'cycling', 'swimming', 'other'] as const

function formatTimer(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`
}

function localDateTime() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function newDraft(kind: WorkoutKind = 'strength'): DraftValue {
  return {
    title: kind === 'strength' ? 'Strength session' : kind === 'cardio' ? 'Cardio session' : 'Mobility session',
    kind,
    durationMin: 45,
    effort: 6,
    notes: '',
    exercises: [],
    cardio: kind === 'cardio' ? { activity: 'running' } : undefined,
    mobilityActivity: kind === 'mobility' ? 'Stretching' : undefined,
    startedAt: localDateTime(),
    savedAt: new Date().toISOString(),
  }
}

function fromRoutine(routine: WorkoutRoutine): DraftValue {
  return {
    ...routine,
    title: routine.title,
    durationMin: 45,
    effort: 6,
    notes: '',
    startedAt: localDateTime(),
    savedAt: new Date().toISOString(),
    exercises: routine.exercises.map((exercise) => ({
      ...exercise,
      id: crypto.randomUUID(),
      sets: exercise.sets.map((set) => ({ ...set, id: crypto.randomUUID(), kind: 'working', notes: '' })),
    })),
  }
}

function fromSession(session: WorkoutSession): DraftValue {
  return {
    ...cloneWorkoutForRepeat(session),
    startedAt: localDateTime(),
    savedAt: new Date().toISOString(),
    editingWorkoutId: session.id,
  }
}

export function WorkoutBuilder({
  routines,
  customExercises,
  draft,
  units,
  weightKg,
  onDraftChange,
  onSaveWorkout,
  onSaveRoutine,
  onRemoveRoutine,
  onSaveCustomExercise,
}: {
  routines: WorkoutRoutine[]
  customExercises: ExerciseDefinition[]
  draft: WorkoutDraft | null
  units: 'metric' | 'imperial'
  weightKg: number
  onDraftChange: (draft: WorkoutDraft | null) => void
  onSaveWorkout: (workout: WorkoutSession) => void
  onSaveRoutine: (routine: WorkoutRoutine) => void
  onRemoveRoutine: (id: string) => void
  onSaveCustomExercise: (exercise: ExerciseDefinition) => void
}) {
  const [form, setForm] = useState<DraftValue | null>(draft)
  const [exerciseSearch, setExerciseSearch] = useState('')
  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState('')
  const [customBodyweight, setCustomBodyweight] = useState(false)
  const [formError, setFormError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [clockNow, setClockNow] = useState(() => Date.now())
  const [restRemaining, setRestRemaining] = useState(0)
  const startedAt = form?.startedAt

  useEffect(() => setForm(draft), [draft])
  useEffect(() => {
    if (!startedAt) return
    const interval = window.setInterval(() => setClockNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [startedAt])
  useEffect(() => {
    if (restRemaining <= 0) return
    const timeout = window.setTimeout(() => setRestRemaining((remaining) => Math.max(0, remaining - 1)), 1000)
    return () => window.clearTimeout(timeout)
  }, [restRemaining])

  const visibleExercises = useMemo(() => {
    const query = exerciseSearch.trim().toLowerCase()
    return [...EXERCISE_LIBRARY, ...customExercises].filter((exercise) => !query || `${exercise.name} ${exercise.primaryMuscle} ${exercise.equipment}`.toLowerCase().includes(query)).slice(0, 8)
  }, [exerciseSearch, customExercises])

  function setDraft(next: DraftValue | null) {
    setForm(next)
    onDraftChange(next ? { ...next, savedAt: new Date().toISOString() } : null)
  }

  function updateForm(updates: Partial<DraftValue>) {
    if (!form) return
    setDraft({ ...form, ...updates, savedAt: new Date().toISOString() })
    setConfirmation('')
  }

  function chooseKind(kind: WorkoutKind) {
    if (!form) return
    updateForm({
      kind,
      exercises: kind === 'strength' ? form.exercises : [],
      cardio: kind === 'cardio' ? form.cardio ?? { activity: 'running' } : undefined,
      mobilityActivity: kind === 'mobility' ? form.mobilityActivity ?? 'Stretching' : undefined,
      title: form.title.replace(/(Strength|Cardio|Mobility) session/i, `${kind[0].toUpperCase()}${kind.slice(1)} session`),
    })
  }

  function addExercise(definition: (typeof EXERCISE_LIBRARY)[number]) {
    if (!form) return
    updateForm({ exercises: [...form.exercises, toWorkoutExercise(definition)] })
    setExerciseSearch('')
  }

  function addCustomExercise() {
    if (!form || customName.trim().length < 2) return
    const custom: ExerciseDefinition = {
      id: `custom-${crypto.randomUUID()}`,
      name: customName.trim().slice(0, 80),
      primaryMuscle: customMuscle.trim().slice(0, 40) || 'Other',
      secondaryMuscles: [],
      equipment: customBodyweight ? 'Bodyweight' : 'Custom',
      category: 'Custom',
      bodyweight: customBodyweight,
    }
    onSaveCustomExercise(custom)
    updateForm({ exercises: [...form.exercises, toWorkoutExercise(custom)] })
    setCustomName('')
    setCustomMuscle('')
    setCustomBodyweight(false)
  }

  function updateExercise(exerciseId: string, update: (exercise: WorkoutExercise) => WorkoutExercise) {
    if (!form) return
    updateForm({ exercises: form.exercises.map((exercise) => exercise.id === exerciseId ? update(exercise) : exercise) })
  }

  function reorderExercise(exerciseId: string, direction: -1 | 1) {
    if (!form) return
    const index = form.exercises.findIndex((exercise) => exercise.id === exerciseId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= form.exercises.length) return
    const exercises = [...form.exercises]
    ;[exercises[index], exercises[target]] = [exercises[target], exercises[index]]
    updateForm({ exercises })
  }

  function updateSet(exerciseId: string, setId: string, updates: Partial<ExerciseSet>) {
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => set.id === setId ? { ...set, ...updates } : set),
    }))
  }

  function moveSet(exerciseId: string, setId: string, direction: -1 | 1) {
    updateExercise(exerciseId, (exercise) => {
      const index = exercise.sets.findIndex((set) => set.id === setId)
      const target = index + direction
      if (index < 0 || target < 0 || target >= exercise.sets.length) return exercise
      const sets = [...exercise.sets]
      ;[sets[index], sets[target]] = [sets[target], sets[index]]
      return { ...exercise, sets }
    })
  }

  function save() {
    if (!form) return
    const startedAt = new Date(form.startedAt)
    if (!Number.isFinite(startedAt.getTime())) return setFormError('Choose a valid workout date and start time.')
    if (!Number.isInteger(form.durationMin) || form.durationMin < 1 || form.durationMin > 600) return setFormError('Workout duration must be between 1 and 600 minutes.')
    if (!Number.isInteger(form.effort) || form.effort < 1 || form.effort > 10) return setFormError('Effort must be between 1 and 10.')
    if (form.kind === 'strength') {
      const hasWork = form.exercises.some((exercise) => exercise.sets.some((set) => set.reps > 0))
      if (!form.exercises.length || !hasWork) return setFormError('Add at least one exercise with a rep count before saving.')
      if (form.exercises.some((exercise) => exercise.sets.some((set) => set.reps < 1 || set.reps > 500 || (set.weightKg !== null && (set.weightKg < 0 || set.weightKg > 1000))))) {
        return setFormError('Check the reps and load values. Reps must be 1–500 and load cannot exceed 1,000 kg.')
      }
    }
    if (form.kind === 'cardio' && form.cardio?.distanceKm !== undefined && (form.cardio.distanceKm <= 0 || form.cardio.distanceKm > 1000)) {
      return setFormError('Distance must be between 0 and 1,000 km.')
    }
    const workout: WorkoutSession = {
      id: form.editingWorkoutId ?? crypto.randomUUID(),
      title: form.title.trim().slice(0, 80) || `${form.kind[0].toUpperCase()}${form.kind.slice(1)} session`,
      kind: form.kind,
      durationMin: form.durationMin,
      effort: form.effort,
      loggedAt: startedAt.toISOString(),
      notes: form.notes?.trim().slice(0, 1000),
      exercises: form.kind === 'strength' ? form.exercises : [],
      cardio: form.kind === 'cardio' ? form.cardio : undefined,
      mobilityActivity: form.kind === 'mobility' ? form.mobilityActivity?.slice(0, 60) : undefined,
    }
    const activeCalories = estimateActiveCalories(workout, weightKg)
    const hydrationMl = estimateWorkoutHydration(workout)
    const setCount = workingSets(workout)
    const volume = Math.round(sessionVolume(workout))
    onSaveWorkout(workout)
    setForm(null)
    setFormError('')
    setConfirmation(`Saved ${workout.title}: about ${activeCalories} active kcal, +${hydrationMl} ml estimated fluid${workout.kind === 'strength' ? `, ${setCount} working sets and ${volume.toLocaleString()} kg·reps` : ''}. Today's targets have been recalculated.`)
  }

  function saveRoutine() {
    if (!form || (form.kind === 'strength' && !form.exercises.length)) return
    onSaveRoutine({
      id: crypto.randomUUID(),
      title: form.title.trim().slice(0, 80) || `${form.kind[0].toUpperCase()}${form.kind.slice(1)} routine`,
      kind: form.kind,
      exercises: form.exercises,
      cardio: form.cardio,
      mobilityActivity: form.mobilityActivity,
      createdAt: new Date().toISOString(),
    })
    setConfirmation('Routine saved for next time.')
  }

  if (!form) {
    return (
      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="start-workout-heading">
        <div className="flex flex-col gap-1">
          <h2 id="start-workout-heading" className="text-lg font-semibold text-foreground">Ready to train?</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Start a session, repeat a recent workout, or load a saved routine.</p>
        </div>
        {routines.length > 0 && (
          <div className="flex flex-col gap-2" aria-label="Saved routines">
            {routines.map((routine) => (
              <div key={routine.id} className="flex items-center gap-2 rounded-2xl bg-secondary p-3">
                <button type="button" onClick={() => setDraft(fromRoutine(routine))} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-medium text-foreground">{routine.title}</span>
                  <span className="text-xs text-muted-foreground">{routine.exercises.length} exercises · start routine</span>
                </button>
                <button type="button" aria-label={`Delete ${routine.title} routine`} onClick={() => onRemoveRoutine(routine.id)} className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive"><Trash2 className="size-4" /></button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {KIND_OPTIONS.map(({ value, label }) => (
            <button key={value} type="button" onClick={() => setDraft(newDraft(value))} className="min-h-11 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground">Start {label.toLowerCase()}</button>
          ))}
        </div>
        {confirmation && <p role="status" className="text-sm text-primary">{confirmation}</p>}
      </section>
    )
  }

  const workingSetCount = form.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.kind === 'working').length, 0)
  const volumeKg = form.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.kind === 'working' && set.weightKg !== null).reduce((setSum, set) => setSum + (set.weightKg ?? 0) * set.reps, 0), 0)
  const weightUnit = units === 'imperial' ? 'lb' : 'kg'
  const elapsedSeconds = Number.isFinite(Date.parse(form.startedAt)) ? Math.max(0, Math.floor((clockNow - Date.parse(form.startedAt)) / 1000)) : 0
  const elapsedLabel = formatTimer(elapsedSeconds)

  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-card p-5 ring-1 ring-border" aria-labelledby="workout-builder-heading">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="workout-builder-heading" className="text-lg font-semibold text-foreground">{form.editingWorkoutId ? 'Edit workout' : 'Workout in progress'}</h2>
          <p className="text-xs text-muted-foreground">Draft saves on this device as you go.</p>
        </div>
        <button type="button" onClick={() => { setDraft(null); setFormError('') }} aria-label="Close workout draft" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground"><X className="size-4" /></button>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Workout timer</span>
          <span className="font-mono text-xl font-semibold text-foreground" aria-live="off">{elapsedLabel}</span>
        </div>
        <div className="flex flex-col gap-1 text-right">
          <span className="text-xs font-medium text-muted-foreground">Rest timer</span>
          <span className="font-mono text-xl font-semibold text-foreground" role="timer" aria-live="polite">{formatTimer(restRemaining)}</span>
        </div>
        <div className="col-span-2 flex flex-wrap items-center gap-2" role="group" aria-label="Start rest timer">
          {[30, 60, 90].map((seconds) => <button key={seconds} type="button" onClick={() => setRestRemaining(seconds)} className="min-h-10 min-w-14 rounded-full bg-card px-3 text-sm font-medium text-foreground">{seconds}s</button>)}
          {restRemaining > 0 && <button type="button" onClick={() => setRestRemaining(0)} className="min-h-10 rounded-full px-3 text-sm font-medium text-muted-foreground">Stop</button>}
        </div>
      </div>
      <Segmented legend="Workout type" name="workout-kind" value={form.kind} onChange={chooseKind} options={KIND_OPTIONS} />
      <NumberInput label="Duration" value={form.durationMin} min={1} max={600} unit="min" onChange={(value) => updateForm({ durationMin: value === '' ? 0 : value })} />
      <details className="rounded-2xl bg-secondary p-3">
        <summary className="cursor-pointer text-sm font-medium text-foreground">Session details</summary>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex flex-col gap-2 text-sm font-medium text-foreground">Workout name<input value={form.title} onChange={(event) => updateForm({ title: event.target.value })} maxLength={80} className="min-h-11 rounded-xl border border-input bg-background px-3 text-base font-normal" /></label>
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-foreground">Date &amp; start time<input type="datetime-local" value={form.startedAt} onChange={(event) => updateForm({ startedAt: event.target.value })} className="min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-2 text-sm font-normal" /></label>
          <NumberInput label="Effort (RPE)" value={form.effort} min={1} max={10} unit="/ 10" onChange={(value) => updateForm({ effort: value === '' ? 0 : value })} />
          <label className="flex flex-col gap-2 text-sm font-medium text-foreground">Notes <span className="text-xs font-normal text-muted-foreground">Optional</span><textarea value={form.notes ?? ''} onChange={(event) => updateForm({ notes: event.target.value.slice(0, 1000) })} maxLength={1000} rows={3} placeholder="How did it feel? Anything to remember?" className="rounded-xl border border-input bg-background px-3 py-2 text-base font-normal" /></label>
        </div>
      </details>

      {form.kind === 'strength' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="exercise-search" className="text-sm font-medium text-foreground">Add exercise</label>
            <input id="exercise-search" type="search" value={exerciseSearch} onChange={(event) => setExerciseSearch(event.target.value)} placeholder="Search name, muscle or equipment" className="min-h-11 rounded-xl border border-input bg-background px-3 text-base" />
            {(exerciseSearch || !form.exercises.length) && (
              <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-2xl border border-border bg-background p-2" aria-label="Exercise results">
                {visibleExercises.map((exercise) => (
                  <li key={exercise.id}><button type="button" onClick={() => addExercise(exercise)} className="flex min-h-11 w-full flex-col items-start justify-center rounded-xl px-3 py-2 text-left hover:bg-secondary"><span className="text-sm font-medium text-foreground">{exercise.name}</span><span className="text-xs text-muted-foreground">{exercise.primaryMuscle} · {exercise.equipment}</span></button></li>
                ))}
                {visibleExercises.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No matches. Add it as a custom exercise below.</li>}
              </ul>
            )}
          </div>
          <details className="rounded-2xl bg-secondary p-3">
            <summary className="cursor-pointer text-sm font-medium text-foreground">Create custom exercise</summary>
            <div className="mt-3 flex flex-col gap-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-foreground">Exercise name<input value={customName} onChange={(event) => setCustomName(event.target.value)} maxLength={80} className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm" /></label>
              <label className="flex flex-col gap-1 text-xs font-medium text-foreground">Primary muscle<input value={customMuscle} onChange={(event) => setCustomMuscle(event.target.value)} maxLength={40} placeholder="e.g. Back" className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm" /></label>
              <label className="flex min-h-10 items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={customBodyweight} onChange={(event) => setCustomBodyweight(event.target.checked)} className="size-4 accent-primary" />Bodyweight exercise</label>
              <button type="button" onClick={addCustomExercise} disabled={customName.trim().length < 2} className="min-h-10 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50">Add custom exercise</button>
            </div>
          </details>
          <div className="flex flex-col gap-3">
            {form.exercises.map((exercise, exerciseIndex) => (
              <article key={exercise.id} className="flex flex-col gap-3 rounded-2xl border border-border p-3" aria-label={exercise.name}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-foreground">{exercise.name}</h3><p className="text-xs text-muted-foreground">{exercise.primaryMuscle} · {exercise.equipment}</p></div>
                  <button type="button" onClick={() => reorderExercise(exercise.id, -1)} disabled={exerciseIndex === 0} aria-label={`Move ${exercise.name} up`} className="flex size-8 items-center justify-center rounded-full bg-secondary disabled:opacity-40"><ArrowUp className="size-4" /></button>
                  <button type="button" onClick={() => reorderExercise(exercise.id, 1)} disabled={exerciseIndex === form.exercises.length - 1} aria-label={`Move ${exercise.name} down`} className="flex size-8 items-center justify-center rounded-full bg-secondary disabled:opacity-40"><ArrowDown className="size-4" /></button>
                  <button type="button" onClick={() => updateForm({ exercises: form.exercises.filter((item) => item.id !== exercise.id) })} aria-label={`Remove ${exercise.name}`} className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="size-4" /></button>
                </div>
                <div className="flex flex-col gap-2">
                  {exercise.sets.map((set, setIndex) => (
                    <div key={set.id} className="rounded-xl bg-secondary p-2">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">Set {setIndex + 1}</span>
                        <div className="flex items-center gap-1">
                          <select aria-label={`Set ${setIndex + 1} type`} value={set.kind} onChange={(event) => updateSet(exercise.id, set.id, { kind: event.target.value as ExerciseSet['kind'] })} className="h-8 rounded-lg border border-input bg-card px-2 text-xs"><option value="working">Working</option><option value="warmup">Warm-up</option></select>
                          <button type="button" onClick={() => moveSet(exercise.id, set.id, -1)} disabled={setIndex === 0} aria-label={`Move set ${setIndex + 1} up`} className="flex size-8 items-center justify-center rounded-full bg-card disabled:opacity-40"><ArrowUp className="size-3.5" /></button>
                          <button type="button" onClick={() => moveSet(exercise.id, set.id, 1)} disabled={setIndex === exercise.sets.length - 1} aria-label={`Move set ${setIndex + 1} down`} className="flex size-8 items-center justify-center rounded-full bg-card disabled:opacity-40"><ArrowDown className="size-3.5" /></button>
                          <button type="button" onClick={() => updateExercise(exercise.id, (item) => ({ ...item, sets: item.sets.filter((row) => row.id !== set.id) }))} aria-label={`Remove set ${setIndex + 1}`} className="flex size-8 items-center justify-center rounded-full text-muted-foreground"><Trash2 className="size-3.5" /></button>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <NumberInput label="Reps" value={set.reps} min={0} max={500} onChange={(reps) => updateSet(exercise.id, set.id, { reps: reps === '' ? 0 : reps })} />
                        <NumberInput label={`Load ${set.weightKg === null ? '(optional)' : ''}`} value={set.weightKg === null ? '' : units === 'imperial' ? Math.round(set.weightKg * LB_PER_KG * 10) / 10 : set.weightKg} min={0} max={units === 'imperial' ? 2204 : 1000} step={0.5} unit={weightUnit} onChange={(value) => updateSet(exercise.id, set.id, { weightKg: value === '' ? null : units === 'imperial' ? value / LB_PER_KG : value })} />
                        <NumberInput label="RPE" value={set.rpe ?? ''} min={1} max={10} onChange={(rpe) => updateSet(exercise.id, set.id, { rpe: rpe === '' ? undefined : rpe })} />
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => updateExercise(exercise.id, (item) => ({ ...item, sets: [...item.sets, { id: crypto.randomUUID(), reps: 8, weightKg: item.bodyweight ? null : item.sets.at(-1)?.weightKg ?? 20, kind: 'working' }] }))} className="flex min-h-10 items-center justify-center gap-2 rounded-xl border border-dashed border-input text-sm font-medium text-foreground"><Plus className="size-4" /> Add set</button>
              </article>
            ))}
            {form.exercises.length === 0 && <p className="rounded-2xl bg-secondary p-3 text-sm leading-relaxed text-muted-foreground">Choose an exercise to begin. Add sets as you train; bodyweight exercises do not require a load.</p>}
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-secondary px-3 py-2 text-xs text-muted-foreground"><span>{workingSetCount} working sets</span><span>{Math.round(volumeKg).toLocaleString()} kg total volume</span></div>
        </div>
      )}

      {form.kind === 'cardio' && (
        <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-3">
          <label className="flex flex-col gap-2 text-sm font-medium text-foreground">Activity<select value={form.cardio?.activity ?? 'running'} onChange={(event) => updateForm({ cardio: { ...form.cardio, activity: event.target.value as NonNullable<WorkoutSession['cardio']>['activity'] } })} className="min-h-11 rounded-xl border border-input bg-background px-3 text-base font-normal">{CARDIO_OPTIONS.map((activity) => <option key={activity} value={activity}>{activity[0].toUpperCase() + activity.slice(1)}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3">
            <NumberInput label="Distance" value={form.cardio?.distanceKm ?? ''} min={0.01} max={1000} step={0.1} unit="km" onChange={(distanceKm) => updateForm({ cardio: { ...form.cardio ?? { activity: 'other' }, distanceKm: distanceKm === '' ? undefined : distanceKm } })} />
            <NumberInput label="Heart rate" value={form.cardio?.heartRate ?? ''} min={40} max={240} unit="bpm" onChange={(heartRate) => updateForm({ cardio: { ...form.cardio ?? { activity: 'other' }, heartRate: heartRate === '' ? undefined : heartRate } })} />
          </div>
          {form.cardio?.distanceKm && form.durationMin > 0 && <p className="text-xs text-muted-foreground">{form.cardio.activity === 'cycling' ? `Average speed ${(form.cardio.distanceKm / (form.durationMin / 60)).toFixed(1)} km/h` : `Average pace ${(form.durationMin / form.cardio.distanceKm).toFixed(1)} min/km`}</p>}
        </div>
      )}

      {form.kind === 'mobility' && <label className="flex flex-col gap-2 text-sm font-medium text-foreground">Session focus<input value={form.mobilityActivity ?? ''} onChange={(event) => updateForm({ mobilityActivity: event.target.value.slice(0, 60) })} maxLength={60} placeholder="Stretching, yoga, recovery" className="min-h-11 rounded-xl border border-input bg-background px-3 text-base font-normal" /></label>}
      {(form.kind !== 'strength' || form.exercises.length > 0) && <button type="button" onClick={saveRoutine} className="min-h-10 rounded-full border border-input text-sm font-medium text-foreground">Save as routine</button>}
      {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
      {confirmation && <p role="status" className="text-sm text-primary">{confirmation}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"><Save className="size-4" />{form.editingWorkoutId ? 'Save changes' : 'Save workout'}</button>
        <button type="button" onClick={() => { setDraft(null); setFormError('') }} className="min-h-12 rounded-full border border-input px-4 text-sm font-medium text-foreground">Discard</button>
      </div>
    </section>
  )
}

function NumberInput({ label, value, onChange, min, max, step = 1, unit }: {
  label: string
  value: number | ''
  onChange: (value: number | '') => void
  min?: number
  max?: number
  step?: number
  unit?: string
}) {
  const inputId = useId()
  return <label htmlFor={inputId} className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">{label}<span className="flex min-h-10 min-w-0 items-center rounded-lg border border-input bg-card focus-within:ring-2 focus-within:ring-ring"><input id={inputId} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={(event) => onChange(event.target.value === '' ? '' : Number(event.target.value))} className="w-full min-w-0 bg-transparent px-2 py-2 text-sm text-foreground outline-none" />{unit && <span className="pr-2 text-xs">{unit}</span>}</span></label>
}
