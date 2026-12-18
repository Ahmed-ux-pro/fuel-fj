import type { MealId } from './nutrition'
import type { PushSchedule } from './push-types'

export const GRACE_MIN = 15

const MEAL_IDS: MealId[] = ['breakfast', 'lunch', 'snack', 'dinner']
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}

export interface DueNotification {
  key: string
  title: string
  body: string
  url: string
}

export function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

export function localNow(timeZone: string, now = new Date()) {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', { ...FORMAT_OPTIONS, timeZone }).formatToParts(now)
  } catch {
    parts = new Intl.DateTimeFormat('en-CA', { ...FORMAT_OPTIONS, timeZone: 'UTC' }).formatToParts(now)
  }
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '00'
  const hour = Number(get('hour')) % 24
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: hour * 60 + Number(get('minute')),
  }
}

export function dueForSchedule(schedule: PushSchedule, timeZone: string, now = new Date()): DueNotification[] {
  if (!schedule?.enabled) return []

  const { date, minutes } = localNow(timeZone, now)
  const muted = schedule.muted?.date === date ? schedule.muted : null
  const due: DueNotification[] = []

  if (schedule.measureDueAt && date >= schedule.measureDueAt) {
    due.push({
      key: `${date}:measure`,
      title: 'Monthly check-in',
      body: 'Update your weight, height and age so your targets stay accurate.',
      url: '/?tab=profile',
    })
  }

  for (const meal of schedule.meals ?? []) {
    if (muted?.meals?.includes(meal.id)) continue
    const at = toMinutes(schedule.mealTimes?.[meal.id] ?? '')
    if (minutes >= at && minutes - at < GRACE_MIN) {
      due.push({
        key: `${date}:meal:${meal.id}`,
        title: `Time for ${meal.name.toLowerCase()}`,
        body: `Aim for about ${meal.kcal} kcal and ${meal.protein} g protein.`,
        url: '/?tab=meals',
      })
    }
  }

  if (schedule.water && !muted?.water) {
    const from = toMinutes(schedule.waterFrom)
    const to = toMinutes(schedule.waterTo)
    const every = Math.max(30, schedule.waterEveryMin || 90)
    if (minutes >= from && minutes <= to) {
      const slot = Math.floor((minutes - from) / every)
      const slotAt = from + slot * every
      if (minutes - slotAt < GRACE_MIN) {
        const target = schedule.waterTargetMl > 0 ? ` to stay on track for ${(schedule.waterTargetMl / 1000).toFixed(1)} L today` : ''
        due.push({
          key: `${date}:water:${slot}`,
          title: 'Drink some water',
          body: `Have a glass now${target}.`,
          url: '/?tab=today',
        })
      }
    }
  }

  return due
}

function addDays(date: string, days: number) {
  const [y, m, d] = date.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + days))
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`
}

// Convert a wall-clock time in a time zone to an epoch timestamp. A second
// pass settles the offset when the date crosses a DST change.
function zonedTimeToUtc(date: string, minutes: number, timeZone: string) {
  const [y, m, d] = date.split('-').map(Number)
  const wall = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
  let t = wall
  for (let i = 0; i < 2; i += 1) {
    const local = localNow(timeZone, new Date(t))
    const [ly, lm, ld] = local.date.split('-').map(Number)
    const localMs = Date.UTC(ly, lm - 1, ld, Math.floor(local.minutes / 60), local.minutes % 60)
    const next = wall - (localMs - t)
    if (next === t) break
    t = next
  }
  return t
}

// The next moment a reminder becomes due, so the background loop can sleep
// until then instead of polling. Returns null when nothing is scheduled.
export function nextDueAt(
  schedule: PushSchedule,
  timeZone: string,
  now = new Date(),
  lastSent: Record<string, true> = {},
): number | null {
  if (!schedule?.enabled) return null

  const { date } = localNow(timeZone, now)
  const nowMs = now.getTime()
  const muted = schedule.muted?.date === date ? schedule.muted : null
  const candidates: number[] = []

  if (schedule.measureDueAt) {
    if (date >= schedule.measureDueAt) {
      if (!lastSent[`${date}:measure`]) return nowMs
      candidates.push(zonedTimeToUtc(addDays(date, 1), 0, timeZone))
    } else {
      candidates.push(zonedTimeToUtc(schedule.measureDueAt, 0, timeZone))
    }
  }

  for (const meal of schedule.meals ?? []) {
    if (muted?.meals?.includes(meal.id)) continue
    const at = toMinutes(schedule.mealTimes?.[meal.id] ?? '')
    for (const offset of [0, 1]) {
      const t = zonedTimeToUtc(addDays(date, offset), at, timeZone)
      if (t > nowMs) candidates.push(t)
    }
  }

  if (schedule.water && !muted?.water) {
    const from = toMinutes(schedule.waterFrom)
    const to = toMinutes(schedule.waterTo)
    const every = Math.max(30, schedule.waterEveryMin || 90)
    for (const offset of [0, 1]) {
      const day = addDays(date, offset)
      for (let m = from; m <= to; m += every) {
        const t = zonedTimeToUtc(day, m, timeZone)
        if (t > nowMs) candidates.push(t)
      }
    }
  }

  return candidates.length > 0 ? Math.min(...candidates) : null
}

export function sanitizeTimeZone(value: unknown) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 64) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return value
  } catch {
    return 'UTC'
  }
}

function safeTime(value: unknown, fallback: string) {
  return typeof value === 'string' && TIME_PATTERN.test(value) ? value : fallback
}

function safeDate(value: unknown) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return null
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : null
}

function safeInt(value: unknown, min: number, max: number, fallback: number) {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.round(parsed))) : fallback
}

export function sanitizeSchedule(input: unknown): PushSchedule {
  const raw = (input ?? {}) as Partial<PushSchedule> & { muted?: { date?: unknown; meals?: unknown; water?: unknown } }

  const mealTimes = {} as Record<MealId, string>
  for (const id of MEAL_IDS) mealTimes[id] = safeTime(raw.mealTimes?.[id], '08:00')

  const meals = Array.isArray(raw.meals)
    ? raw.meals.slice(0, 4).flatMap((meal) => {
        if (!meal || typeof meal !== 'object') return []
        const item = meal as { id?: unknown; name?: unknown; kcal?: unknown; protein?: unknown }
        if (!MEAL_IDS.includes(item.id as MealId)) return []
        return [
          {
            id: item.id as MealId,
            name: typeof item.name === 'string' ? item.name.slice(0, 40) : 'Meal',
            kcal: safeInt(item.kcal, 0, 5000, 0),
            protein: safeInt(item.protein, 0, 500, 0),
          },
        ]
      })
    : []

  const mutedMeals = Array.isArray(raw.muted?.meals)
    ? raw.muted.meals.filter((id): id is MealId => MEAL_IDS.includes(id as MealId))
    : []

  return {
    enabled: raw.enabled === true,
    mealTimes,
    water: raw.water !== false,
    waterEveryMin: safeInt(raw.waterEveryMin, 30, 240, 90),
    waterFrom: safeTime(raw.waterFrom, '08:00'),
    waterTo: safeTime(raw.waterTo, '21:00'),
    measureDueAt: safeDate(raw.measureDueAt),
    meals,
    waterTargetMl: safeInt(raw.waterTargetMl, 0, 10_000, 0),
    muted: {
      date: safeDate(raw.muted?.date) ?? '',
      meals: mutedMeals,
      water: raw.muted?.water === true,
    },
  }
}
