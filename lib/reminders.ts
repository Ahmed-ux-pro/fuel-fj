import type { MealTarget } from './nutrition'
import type { ReminderSettings } from './storage'

const FIRED_KEY = 'fuel:fired'

function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function toMinutes(hhmm: string) {
  const [hours, minutes] = hhmm.split(':').map(Number)
  return hours * 60 + minutes
}

function readFired() {
  try {
    const raw = localStorage.getItem(FIRED_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, true> : {}
  } catch {
    return {}
  }
}

function writeFired(value: Record<string, true>) {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify(value))
  } catch {
    // A later app open can retry after storage becomes available.
  }
}

export type Permission = NotificationPermission | 'unsupported'

const GRACE_MIN = 15

export function notificationPermission(): Permission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export async function registerWorker() {
  if (!('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register('/sw.js')
  } catch {
    // Notifications still work through the in-page Notification API.
  }
}

export async function requestNotifications(): Promise<Permission> {
  if (notificationPermission() === 'unsupported') return 'unsupported'
  const result = await Notification.requestPermission()
  if (result === 'granted') await registerWorker()
  return result
}

export async function showReminder(title: string, body: string, tag: string, url = '/') {
  if (notificationPermission() !== 'granted') return
  const options: NotificationOptions = { body, tag, icon: '/app-icon.png', badge: '/app-icon.png', data: { url } }
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (reg) await reg.showNotification(title, options)
  else new Notification(title, options)
}

interface DueInput {
  now: Date
  reminders: ReminderSettings
  meals: MealTarget[]
  waterMl: number
  waterTargetMl: number
  measurementDue: boolean
}

interface Due {
  key: string
  title: string
  body: string
  url: string
}

export function nextReminder({ now, reminders, meals, waterMl, waterTargetMl, measurementDue }: DueInput) {
  if (!reminders.enabled) return null
  if (measurementDue) return { title: 'Monthly check-in', when: 'Due now' }

  const candidates: { title: string; at: Date }[] = []
  const addCandidate = (title: string, dayOffset: number, minutes: number) => {
    const at = new Date(now)
    at.setDate(at.getDate() + dayOffset)
    at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
    if (at > now) candidates.push({ title, at })
  }

  for (let dayOffset = 0; dayOffset <= 1; dayOffset += 1) {
    for (const meal of meals) {
      addCandidate(`Meal: ${meal.name}`, dayOffset, toMinutes(reminders.mealTimes[meal.id]))
    }

    if (reminders.water && (dayOffset > 0 || waterMl < waterTargetMl)) {
      const from = toMinutes(reminders.waterFrom)
      const to = toMinutes(reminders.waterTo)
      const every = Math.max(30, reminders.waterEveryMin || 90)
      for (let minutes = from; minutes <= to; minutes += every) {
        addCandidate('Water', dayOffset, minutes)
      }
    }
  }

  const next = candidates.sort((a, b) => a.at.getTime() - b.at.getTime())[0]
  if (!next) return null
  const today = dateKey(now) === dateKey(next.at)
  const time = next.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return { title: next.title, when: today ? `Today at ${time}` : `Tomorrow at ${time}` }
}

export function dueReminders({ now, reminders, meals, waterMl, waterTargetMl, measurementDue }: DueInput): Due[] {
  const today = dateKey(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const due: Due[] = []

  if (!reminders.enabled) return due

  if (measurementDue) {
    due.push({
      key: `${today}:measure`,
      title: 'Monthly check-in',
      body: "It's been a month. Update your weight, height and age so your targets stay accurate.",
      url: '/?tab=profile',
    })
  }

  for (const meal of meals) {
    const at = toMinutes(reminders.mealTimes[meal.id])
    if (nowMin >= at && nowMin - at < GRACE_MIN) {
      due.push({
        key: `${today}:meal:${meal.id}`,
        title: `Time for ${meal.name.toLowerCase()}`,
        body: `Aim for about ${meal.kcal} kcal and ${meal.protein} g protein.`,
        url: '/?tab=meals',
      })
    }
  }

  const from = toMinutes(reminders.waterFrom)
  const to = toMinutes(reminders.waterTo)
  if (reminders.water && waterMl < waterTargetMl && nowMin >= from && nowMin <= to) {
    const slot = Math.floor((nowMin - from) / reminders.waterEveryMin)
    const slotAt = from + slot * reminders.waterEveryMin
    if (nowMin - slotAt < GRACE_MIN) {
      due.push({
        key: `${today}:water:${slot}`,
        title: 'Drink some water',
        body: `${(waterMl / 1000).toFixed(1)} of ${(waterTargetMl / 1000).toFixed(1)} L so far today. Have a glass now.`,
        url: '/?tab=today',
      })
    }
  }

  return due
}

export async function fireDue(due: Due[]) {
  if (due.length === 0) return
  const today = dateKey()
  const fired = readFired()
  const fresh = Object.fromEntries(Object.entries(fired).filter(([k]) => k.startsWith(today)))
  for (const item of due) {
    if (fresh[item.key]) continue
    fresh[item.key] = true
    await showReminder(item.title, item.body, item.key, item.url)
  }
  writeFired(fresh)
}
