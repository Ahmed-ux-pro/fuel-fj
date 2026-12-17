import type { MealTarget } from './nutrition'
import { KEYS, dateKey, readJSON, toMinutes, writeJSON, type ReminderSettings } from './storage'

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
  const fired = readJSON<Record<string, true>>(KEYS.fired, {})
  const fresh = Object.fromEntries(Object.entries(fired).filter(([k]) => k.startsWith(today)))
  for (const item of due) {
    if (fresh[item.key]) continue
    fresh[item.key] = true
    await showReminder(item.title, item.body, item.key, item.url)
  }
  writeJSON(KEYS.fired, fresh)
}
