import { MEAL_TEMPLATES, type MealId } from './nutrition'

export interface CustomMeal {
  id: string
  name: string
  slot: MealId
  kcal: number
  protein: number
  carbs: number
  fat: number
  quantity?: number
  servingSize?: string
  photo?: string
  loggedAt: string
}

export interface DayTarget {
  kcal: number
  protein: number
  carbs: number
  fat: number
  waterMl: number
}

export interface DayLog {
  eaten: Partial<Record<MealId, boolean>>
  waterMl: number
  waterEntries?: WaterIntakeEntry[]
  custom: CustomMeal[]
  target?: DayTarget
}

export type DayLogs = Record<string, DayLog>

export type WorkoutKind = 'strength' | 'cardio' | 'mobility'
export type SetKind = 'warmup' | 'working'

export interface ExerciseSet {
  id: string
  reps: number
  weightKg: number | null
  rpe?: number
  kind: SetKind
  notes?: string
}

export interface WorkoutExercise {
  id: string
  exerciseId: string
  name: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  category: string
  bodyweight: boolean
  sets: ExerciseSet[]
}

export interface CardioDetails {
  activity: 'running' | 'walking' | 'cycling' | 'swimming' | 'other'
  distanceKm?: number
  heartRate?: number
}

export interface WorkoutSession {
  id: string
  title: string
  kind: WorkoutKind
  durationMin: number
  effort: number
  loggedAt: string
  notes?: string
  exercises: WorkoutExercise[]
  cardio?: CardioDetails
  mobilityActivity?: string
}

export interface WorkoutRoutine {
  id: string
  title: string
  kind: WorkoutKind
  exercises: WorkoutExercise[]
  cardio?: CardioDetails
  mobilityActivity?: string
  createdAt: string
}

export type WorkoutDraft = Omit<WorkoutSession, 'id' | 'loggedAt'> & {
  startedAt: string
  savedAt: string
  editingWorkoutId?: string
}

export interface WaterIntakeEntry {
  id: string
  amountMl: number
  loggedAt: string
}

export interface ReminderSettings {
  enabled: boolean
  mealTimes: Record<MealId, string>
  water: boolean
  waterEveryMin: number
  waterFrom: string
  waterTo: string
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  mealTimes: { breakfast: '07:30', lunch: '12:30', snack: '16:00', dinner: '19:30' },
  water: true,
  waterEveryMin: 90,
  waterFrom: '08:00',
  waterTo: '21:00',
}

export const EMPTY_DAY: DayLog = { eaten: {}, waterMl: 0, custom: [] }

export const KEYS = {
  profile: 'fuel:profile',
  days: 'fuel:days',
  reminders: 'fuel:reminders',
  measuredAt: 'fuel:measured-at',
  workouts: 'fuel:workouts',
  workoutRoutines: 'fuel:workout-routines',
  workoutDraft: 'fuel:workout-draft',
  customExercises: 'fuel:custom-exercises',
  fired: 'fuel:fired',
} as const

export const MEASURE_EVERY_DAYS = 30
const DAYS_TO_KEEP = 120

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function dateKey(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function parseKey(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function pruneDays(days: DayLogs): DayLogs {
  const keys = Object.keys(days).sort().reverse().slice(0, DAYS_TO_KEEP)
  return Object.fromEntries(keys.map((k) => [k, days[k]]))
}

export function dayTotals(log: DayLog) {
  const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  const t = log.target
  if (t) {
    for (const meal of MEAL_TEMPLATES) {
      if (!log.eaten[meal.id] || log.custom.some((custom) => custom.slot === meal.id)) continue
      totals.kcal += Math.round(t.kcal * meal.share)
      totals.protein += Math.round(t.protein * meal.share)
      totals.carbs += Math.round(t.carbs * meal.share)
      totals.fat += Math.round(t.fat * meal.share)
    }
  }
  for (const c of log.custom) {
    const quantity = Number.isFinite(c.quantity) && (c.quantity ?? 0) > 0 ? c.quantity ?? 1 : 1
    totals.kcal += Math.round(c.kcal * quantity)
    totals.protein += Math.round(c.protein * quantity)
    totals.carbs += Math.round(c.carbs * quantity)
    totals.fat += Math.round(c.fat * quantity)
  }
  return totals
}

export type Totals = ReturnType<typeof dayTotals>

export function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`
}

export function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function guessSlot(mealTimes: Record<MealId, string>, now = new Date()): MealId {
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const order = (Object.keys(mealTimes) as MealId[]).sort((a, b) => toMinutes(mealTimes[a]) - toMinutes(mealTimes[b]))
  let slot = order[0]
  for (const id of order) if (toMinutes(mealTimes[id]) - 60 <= nowMin) slot = id
  return slot
}
