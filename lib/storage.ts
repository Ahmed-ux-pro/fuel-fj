import { MEAL_TEMPLATES, type MealId } from './nutrition'

export interface CustomMeal {
  id: string
  name: string
  slot: MealId
  kcal: number
  protein: number
  carbs: number
  fat: number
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
  custom: CustomMeal[]
  target?: DayTarget
}

export type DayLogs = Record<string, DayLog>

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
  fired: 'fuel:fired',
} as const

export const MEASURE_EVERY_DAYS = 30
const BACKUP_VERSION = 1
const BACKUP_MEAL_IDS: MealId[] = ['breakfast', 'lunch', 'snack', 'dinner']
const BACKUP_TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const BACKUP_DATE = /^\d{4}-\d{2}-\d{2}$/

export interface FuelBackup {
  version: 1
  exportedAt: string
  data: {
    profile: Record<string, unknown>
    days: DayLogs
    reminders: ReminderSettings
    measuredAt: string
  }
}

export function createDataBackup(): FuelBackup {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      profile: readJSON<Record<string, unknown>>(KEYS.profile, {}),
      days: readJSON<DayLogs>(KEYS.days, {}),
      reminders: readJSON<ReminderSettings>(KEYS.reminders, DEFAULT_REMINDERS),
      measuredAt: readJSON<string>(KEYS.measuredAt, ''),
    },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteBetween(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function validTarget(value: unknown): value is DayTarget {
  if (!isRecord(value)) return false
  return (
    isFiniteBetween(value.kcal, 0, 10000) &&
    isFiniteBetween(value.protein, 0, 1000) &&
    isFiniteBetween(value.carbs, 0, 2000) &&
    isFiniteBetween(value.fat, 0, 1000) &&
    isFiniteBetween(value.waterMl, 0, 20000)
  )
}

function validProfile(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const validNumber = (item: unknown, min: number, max: number) => item === '' || isFiniteBetween(item, min, max)
  return (
    (value.units === 'metric' || value.units === 'imperial') &&
    (value.sex === 'male' || value.sex === 'female') &&
    validNumber(value.age, 14, 100) &&
    validNumber(value.weightKg, 30, 300) &&
    validNumber(value.heightCm, 120, 230) &&
    ['sedentary', 'light', 'moderate', 'active', 'athlete'].includes(String(value.activity)) &&
    ['lose', 'maintain', 'gain'].includes(String(value.goal)) &&
    validNumber(value.exerciseMinutes, 0, 600) &&
    ['cold', 'mild', 'warm', 'hot', 'extreme'].includes(String(value.climate)) &&
    typeof value.humid === 'boolean'
  )
}

function validCustomMeal(value: unknown): value is CustomMeal {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 100 &&
    typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 100 &&
    BACKUP_MEAL_IDS.includes(value.slot as MealId) &&
    isFiniteBetween(value.kcal, 0, 10000) &&
    isFiniteBetween(value.protein, 0, 1000) &&
    isFiniteBetween(value.carbs, 0, 2000) &&
    isFiniteBetween(value.fat, 0, 1000) &&
    typeof value.loggedAt === 'string' && value.loggedAt.length <= 64 &&
    (value.photo === undefined || (typeof value.photo === 'string' && value.photo.startsWith('data:image/') && value.photo.length <= 4_000_000))
  )
}

function validDay(value: unknown): value is DayLog {
  if (!isRecord(value) || !isRecord(value.eaten) || !isFiniteBetween(value.waterMl, 0, 100000) || !Array.isArray(value.custom)) return false
  if (!Object.entries(value.eaten).every(([key, eaten]) => BACKUP_MEAL_IDS.includes(key as MealId) && typeof eaten === 'boolean')) return false
  if (value.custom.length > 100 || !value.custom.every(validCustomMeal)) return false
  return value.target === undefined || validTarget(value.target)
}

function validReminders(value: unknown): value is ReminderSettings {
  if (!isRecord(value)) return false
  const mealTimes = value.mealTimes
  if (!isRecord(mealTimes)) return false
  return (
    typeof value.enabled === 'boolean' &&
    BACKUP_MEAL_IDS.every((id) => typeof mealTimes[id] === 'string' && BACKUP_TIME.test(mealTimes[id] as string)) &&
    typeof value.water === 'boolean' &&
    isFiniteBetween(value.waterEveryMin, 30, 240) &&
    typeof value.waterFrom === 'string' && BACKUP_TIME.test(value.waterFrom) &&
    typeof value.waterTo === 'string' && BACKUP_TIME.test(value.waterTo)
  )
}

function parseBackup(value: unknown): FuelBackup | null {
  if (!isRecord(value) || value.version !== BACKUP_VERSION || !isRecord(value.data)) return null
  const data = value.data
  if (!validProfile(data.profile) || !isRecord(data.days) || !validReminders(data.reminders) || typeof data.measuredAt !== 'string') return null
  const dayEntries = Object.entries(data.days)
  if (dayEntries.length > 120 || !dayEntries.every(([key, day]) => BACKUP_DATE.test(key) && validDay(day))) return null
  if (data.measuredAt && (!Number.isFinite(Date.parse(data.measuredAt)) || data.measuredAt.length > 64)) return null
  return value as unknown as FuelBackup
}

export function restoreDataBackup(value: unknown) {
  const backup = parseBackup(value)
  if (!backup) throw new Error('This backup is invalid or uses an unsupported format.')

  const entries: [string, string][] = [
    [KEYS.profile, JSON.stringify(backup.data.profile)],
    [KEYS.days, JSON.stringify(backup.data.days)],
    [KEYS.reminders, JSON.stringify(backup.data.reminders)],
    [KEYS.measuredAt, JSON.stringify(backup.data.measuredAt)],
  ]
  const previous = new Map(entries.map(([key]) => [key, localStorage.getItem(key)]))

  try {
    for (const [key, serialized] of entries) localStorage.setItem(key, serialized)
    localStorage.removeItem(KEYS.fired)
  } catch {
    for (const [key, value] of previous) {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    }
    throw new Error('Not enough browser storage to restore this backup.')
  }
}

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
    totals.kcal += c.kcal
    totals.protein += c.protein
    totals.carbs += c.carbs
    totals.fat += c.fat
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
