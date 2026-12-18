import type { ExerciseSet, WorkoutExercise, WorkoutKind, WorkoutSession } from './storage'

export interface ExerciseInsight {
  exerciseId: string
  exerciseName: string
  volumeKg: number
  workingSets: number
  reps: number
  bestWeightKg: number
  previousVolumeKg?: number
  volumeChangePct?: number
  previousWeightKg?: number
  weightChangeKg?: number
  previousReps?: number
  repsChange?: number
  isPersonalRecord: boolean
}

export interface CardioInsight {
  activity: NonNullable<WorkoutSession['cardio']>['activity']
  previousDistanceKm: number
  currentDistanceKm: number
  distanceChangePct: number
  previousPace: number
  currentPace: number
  paceChangePct: number
  paceUnit: 'min/km' | 'km/h'
  paceImproved: boolean
}

export interface WorkoutSummary {
  todaySessions: WorkoutSession[]
  recentSessions: WorkoutSession[]
  todayMinutes: number
  todayEffort: number
  todayFuelKcal: number
  todayHydrationMl: number
  weekMinutes: number
  weekSessionCount: number
  weekWorkingSets: number
  weekVolumeKg: number
  weekCardioKm: number
  exerciseInsights: ExerciseInsight[]
  personalRecords: ExerciseInsight[]
  cardioComparisons: CardioInsight[]
  weekSessionChange: number | null
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object'
function boundedNumber(value: unknown, min: number, max: number, integer = false): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value))
}

function normalizeSet(value: unknown): ExerciseSet | null {
  if (!isRecord(value)) return null
  const reps = boundedNumber(value.reps, 0, 500, true) ? value.reps : 0
  const weightKg = value.weightKg === null ? null : boundedNumber(value.weightKg, 0, 1000) ? value.weightKg : null
  const kind = value.kind === 'warmup' ? 'warmup' : 'working'
  const rpe = boundedNumber(value.rpe, 1, 10) ? value.rpe : undefined
  return {
    id: typeof value.id === 'string' ? value.id.slice(0, 100) : crypto.randomUUID(),
    reps,
    weightKg,
    rpe,
    kind,
    notes: typeof value.notes === 'string' ? value.notes.slice(0, 300) : undefined,
  }
}

function normalizeExercise(value: unknown): WorkoutExercise | null {
  if (!isRecord(value) || typeof value.name !== 'string' || !value.name.trim()) return null
  const sets = Array.isArray(value.sets) ? value.sets.map(normalizeSet).filter((set): set is ExerciseSet => !!set).slice(0, 80) : []
  return {
    id: typeof value.id === 'string' ? value.id.slice(0, 100) : crypto.randomUUID(),
    exerciseId: typeof value.exerciseId === 'string' ? value.exerciseId.slice(0, 100) : `custom-${value.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: value.name.trim().slice(0, 80),
    primaryMuscle: typeof value.primaryMuscle === 'string' ? value.primaryMuscle.slice(0, 40) : 'Other',
    secondaryMuscles: Array.isArray(value.secondaryMuscles) ? value.secondaryMuscles.filter((x): x is string => typeof x === 'string').slice(0, 8) : [],
    equipment: typeof value.equipment === 'string' ? value.equipment.slice(0, 60) : 'Unspecified',
    category: typeof value.category === 'string' ? value.category.slice(0, 40) : 'Custom',
    bodyweight: value.bodyweight === true,
    sets,
  }
}

function normalizeSession(value: unknown): WorkoutSession | null {
  if (!isRecord(value)) return null
  const kind: WorkoutKind | null = value.kind === 'strength' || value.kind === 'cardio' || value.kind === 'mobility' ? value.kind : null
  const date = typeof value.loggedAt === 'string' && Number.isFinite(Date.parse(value.loggedAt)) ? value.loggedAt : null
  if (!kind || !date || !boundedNumber(value.durationMin, 1, 600, true)) return null
  const title = typeof value.title === 'string' && value.title.trim() ? value.title.trim().slice(0, 80) : 'Workout'
  const effort = boundedNumber(value.effort, 1, 10, true) ? value.effort : 5
  let exercises = Array.isArray(value.exercises) ? value.exercises.map(normalizeExercise).filter((item): item is WorkoutExercise => !!item).slice(0, 50) : []
  if (kind === 'strength' && exercises.length === 0 && boundedNumber(value.sets, 1, 100, true) && boundedNumber(value.reps, 1, 500, true)) {
    const legacyName = title || 'Strength exercise'
    exercises = [{
      id: crypto.randomUUID(), exerciseId: `legacy-${legacyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: legacyName, primaryMuscle: 'Other', secondaryMuscles: [], equipment: 'Unspecified', category: 'Legacy entry',
      bodyweight: !boundedNumber(value.loadKg, 0.01, 1000),
      sets: Array.from({ length: Math.min(100, value.sets) }, () => ({
        id: crypto.randomUUID(), reps: value.reps as number,
        weightKg: boundedNumber(value.loadKg, 0.01, 1000) ? value.loadKg as number : null, kind: 'working' as const,
      })),
    }]
  }
  let cardio: WorkoutSession['cardio']
  if (isRecord(value.cardio)) {
    const activity = ['running', 'walking', 'cycling', 'swimming', 'other'].includes(String(value.cardio.activity))
      ? value.cardio.activity as NonNullable<WorkoutSession['cardio']>['activity'] : 'other'
    cardio = {
      activity,
      distanceKm: boundedNumber(value.cardio.distanceKm, 0.01, 1000) ? value.cardio.distanceKm : undefined,
      heartRate: boundedNumber(value.cardio.heartRate, 40, 240, true) ? value.cardio.heartRate : undefined,
    }
  }
  return {
    id: typeof value.id === 'string' && value.id ? value.id.slice(0, 100) : crypto.randomUUID(),
    title,
    kind,
    durationMin: value.durationMin,
    effort,
    loggedAt: date,
    notes: typeof value.notes === 'string' ? value.notes.slice(0, 1000) : undefined,
    exercises,
    cardio,
    mobilityActivity: typeof value.mobilityActivity === 'string' ? value.mobilityActivity.slice(0, 60) : undefined,
  }
}

export function normalizeWorkouts(value: unknown): WorkoutSession[] {
  return Array.isArray(value) ? value.map(normalizeSession).filter((session): session is WorkoutSession => !!session).slice(0, 500) : []
}

export function normalizeRoutines(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.slice(0, 30).flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.createdAt !== 'string') return []
    const session = normalizeSession({ ...item, loggedAt: item.createdAt, durationMin: 45, effort: 5 })
    return session ? [{
      id: item.id.slice(0, 100),
      title: session.title,
      kind: session.kind,
      exercises: session.exercises,
      cardio: session.cardio,
      mobilityActivity: session.mobilityActivity,
      createdAt: item.createdAt,
    }] : []
  })
}

export function normalizeWorkoutDraft(value: unknown) {
  if (!isRecord(value) || typeof value.startedAt !== 'string' || typeof value.savedAt !== 'string') return null
  const session = normalizeSession({ ...value, id: 'draft', loggedAt: value.startedAt })
  if (!session) return null
  const { id, loggedAt, ...draft } = session
  return {
    ...draft,
    startedAt: loggedAt,
    savedAt: value.savedAt,
    editingWorkoutId: typeof value.editingWorkoutId === 'string' ? value.editingWorkoutId.slice(0, 100) : undefined,
  }
}

export function cloneWorkoutForRepeat(session: WorkoutSession, title = session.title): Omit<WorkoutSession, 'id' | 'loggedAt'> {
  return {
    ...session,
    title: title.slice(0, 80),
    notes: '',
    exercises: session.exercises.map((exercise) => ({
      ...exercise,
      id: crypto.randomUUID(),
      sets: exercise.sets.map((set) => ({ ...set, id: crypto.randomUUID(), kind: 'working', notes: '' })),
    })),
  }
}

export function exerciseVolume(exercise: WorkoutExercise) {
  return exercise.sets.filter((set) => set.kind === 'working' && set.weightKg !== null)
    .reduce((sum, set) => sum + (set.weightKg ?? 0) * set.reps, 0)
}

export function sessionVolume(session: WorkoutSession) {
  return session.exercises.reduce((sum, exercise) => sum + exerciseVolume(exercise), 0)
}

export function workingSets(session: WorkoutSession) {
  return session.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.kind === 'working').length, 0)
}

export function sessionReps(session: WorkoutSession) {
  return session.exercises.reduce((sum, exercise) => sum + exercise.sets
    .filter((set) => set.kind === 'working').reduce((sets, set) => sets + set.reps, 0), 0)
}

export function estimateActiveCalories(session: WorkoutSession, weightKg: number) {
  const duration = Math.max(0, Math.min(600, session.durationMin))
  const effort = Math.max(1, Math.min(10, session.effort))
  const effortBand = effort <= 4 ? 0 : effort <= 7 ? 1 : 2
  let met: number
  if (session.kind === 'strength') met = [3.5, 5, 6][effortBand]
  else if (session.kind === 'mobility') met = [2.3, 2.8, 3.3][effortBand]
  else {
    const activity = session.cardio?.activity ?? 'other'
    const activityMet: Record<NonNullable<WorkoutSession['cardio']>['activity'], number[]> = {
      walking: [2.8, 3.5, 4.5], running: [6.5, 8.3, 10.5], cycling: [4, 6.8, 8.5], swimming: [5.5, 7, 9], other: [3.5, 5, 7],
    }
    met = activityMet[activity][effortBand]
  }
  const netCalories = (met - 1) * 3.5 * Math.max(30, Math.min(300, weightKg)) / 200 * duration
  return Math.max(0, Math.round(netCalories))
}

export function estimateWorkoutHydration(session: WorkoutSession) {
  const effortMultiplier = session.effort <= 4 ? 0.8 : session.effort <= 7 ? 1 : 1.2
  return Math.min(1500, Math.round((session.durationMin / 60) * 450 * effortMultiplier / 50) * 50)
}

function localDayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function compareExercise(exerciseId: string, sessions: WorkoutSession[]): ExerciseInsight | null {
  const history = sessions.filter((session) => session.kind === 'strength')
    .flatMap((session) => session.exercises.filter((exercise) => exercise.exerciseId === exerciseId).map((exercise) => ({ session, exercise })))
    .sort((a, b) => Date.parse(b.session.loggedAt) - Date.parse(a.session.loggedAt))
  if (!history.length) return null
  const current = history[0]
  const previous = history.slice(1).find((item) => Date.parse(item.session.loggedAt) < Date.parse(current.session.loggedAt))
  const currentSets = current.exercise.sets.filter((set) => set.kind === 'working')
  const previousSets = previous?.exercise.sets.filter((set) => set.kind === 'working') ?? []
  const allSets = history.flatMap((item) => item.exercise.sets.filter((set) => set.kind === 'working'))
  const bestWeight = Math.max(0, ...allSets.filter((set) => set.weightKg !== null).map((set) => set.weightKg ?? 0))
  const currentBestWeight = Math.max(0, ...currentSets.filter((set) => set.weightKg !== null).map((set) => set.weightKg ?? 0))
  const previousBestWeight = previous ? Math.max(0, ...previousSets.filter((set) => set.weightKg !== null).map((set) => set.weightKg ?? 0)) : undefined
  const currentReps = currentSets.reduce((sum, set) => sum + set.reps, 0)
  const previousReps = previous ? previousSets.reduce((sum, set) => sum + set.reps, 0) : undefined
  const currentVolume = exerciseVolume(current.exercise)
  const previousVolume = previous ? exerciseVolume(previous.exercise) : undefined
  const volumeChangePct = previousVolume && previousVolume > 0 ? Math.round(((currentVolume - previousVolume) / previousVolume) * 100) : undefined
  return {
    exerciseId,
    exerciseName: current.exercise.name,
    volumeKg: currentVolume,
    workingSets: currentSets.length,
    reps: currentReps,
    bestWeightKg: bestWeight,
    previousVolumeKg: previousVolume,
    volumeChangePct,
    previousWeightKg: previousBestWeight,
    weightChangeKg: previousBestWeight !== undefined ? currentBestWeight - previousBestWeight : undefined,
    previousReps,
    repsChange: previousReps !== undefined ? currentReps - previousReps : undefined,
    isPersonalRecord: !!previous && currentBestWeight > (previousBestWeight ?? 0),
  }
}

function compareCardio(sessions: WorkoutSession[]): CardioInsight[] {
  const activities = [...new Set(sessions.flatMap((session) => session.cardio?.activity ? [session.cardio.activity] : []))]
  return activities.flatMap((activity) => {
    const history = sessions.filter((session) => session.kind === 'cardio' && session.cardio?.activity === activity && (session.cardio.distanceKm ?? 0) > 0)
      .sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt))
    if (history.length < 2) return []
    const [current, previous] = history
    const currentDistanceKm = current.cardio?.distanceKm ?? 0
    const previousDistanceKm = previous.cardio?.distanceKm ?? 0
    const currentPace = activity === 'cycling' ? currentDistanceKm / (current.durationMin / 60) : current.durationMin / currentDistanceKm
    const previousPace = activity === 'cycling' ? previousDistanceKm / (previous.durationMin / 60) : previous.durationMin / previousDistanceKm
    const paceChangePct = previousPace > 0 ? Math.round(((currentPace - previousPace) / previousPace) * 100) : 0
    return [{
      activity,
      previousDistanceKm,
      currentDistanceKm,
      distanceChangePct: Math.round(((currentDistanceKm - previousDistanceKm) / previousDistanceKm) * 100),
      previousPace: Math.round(previousPace * 10) / 10,
      currentPace: Math.round(currentPace * 10) / 10,
      paceChangePct,
      paceUnit: activity === 'cycling' ? 'km/h' as const : 'min/km' as const,
      paceImproved: activity === 'cycling' ? currentPace > previousPace : currentPace < previousPace,
    }]
  })
}

export function summarizeWorkouts(workouts: WorkoutSession[], weightKg: number, now = new Date()): WorkoutSummary {
  const todayKey = localDayKey(now)
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const weekStart = startToday - 6 * 86_400_000
  const twoWeekStart = startToday - 13 * 86_400_000
  const valid = normalizeWorkouts(workouts).sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt))
  const todaySessions = valid.filter((session) => localDayKey(new Date(session.loggedAt)) === todayKey)
  const week = valid.filter((session) => Date.parse(session.loggedAt) >= weekStart && Date.parse(session.loggedAt) < startToday + 86_400_000)
  const previousWeek = valid.filter((session) => Date.parse(session.loggedAt) >= twoWeekStart && Date.parse(session.loggedAt) < weekStart)
  const exerciseIds = [...new Set(todaySessions.flatMap((session) => session.exercises.map((exercise) => exercise.exerciseId)))]
  const exerciseInsights = exerciseIds.map((id) => compareExercise(id, valid)).filter((item): item is ExerciseInsight => !!item)
  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.durationMin, 0)
  const todayEffort = todaySessions.length
    ? todaySessions.reduce((sum, session) => sum + session.effort, 0) / todaySessions.length
    : 0
  const todayFuelKcal = todaySessions.reduce((sum, session) => sum + estimateActiveCalories(session, weightKg), 0)
  const todayHydrationMl = Math.min(2500, todaySessions.reduce((sum, session) => sum + estimateWorkoutHydration(session), 0))
  const weekWorkingSets = week.reduce((sum, session) => sum + workingSets(session), 0)
  const weekVolumeKg = week.reduce((sum, session) => sum + sessionVolume(session), 0)
  const weekCardioKm = week.reduce((sum, session) => sum + (session.cardio?.distanceKm ?? 0), 0)
  const weekSessionChange = previousWeek.length ? week.length - previousWeek.length : null
  return {
    todaySessions,
    recentSessions: valid.slice(0, 12),
    todayMinutes,
    todayEffort,
    todayFuelKcal,
    todayHydrationMl,
    weekMinutes: week.reduce((sum, session) => sum + session.durationMin, 0),
    weekSessionCount: week.length,
    weekWorkingSets,
    weekVolumeKg,
    weekCardioKm,
    exerciseInsights,
    personalRecords: exerciseInsights.filter((insight) => insight.isPersonalRecord),
    cardioComparisons: compareCardio(valid),
    weekSessionChange,
  }
}
