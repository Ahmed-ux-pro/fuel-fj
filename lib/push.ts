import type { PushSchedule } from './push-types'

export type PushStatus = 'unsupported' | 'blocked' | 'off' | 'on'

export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function fetchPublicKey() {
  const response = await fetch('/api/push/public-key', { cache: 'no-store' })
  if (!response.ok) throw new Error('Push is not configured')
  const data = (await response.json()) as { publicKey?: string }
  if (!data.publicKey) throw new Error('Missing public key')
  return data.publicKey
}

async function currentSubscription() {
  if (!pushSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) return null
  return registration.pushManager.getSubscription()
}

async function postSubscribe(subscription: PushSubscription, schedule: PushSchedule) {
  const json = subscription.toJSON()
  const response = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscription: {
        endpoint: subscription.endpoint,
        keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
      },
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      schedule,
    }),
  })
  if (!response.ok) throw new Error('Could not save the subscription')
}

export async function pushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  if (Notification.permission !== 'granted') return 'off'
  const subscription = await currentSubscription()
  return subscription ? 'on' : 'off'
}

export async function enablePush(schedule: PushSchedule): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported'

  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') return 'blocked'

  try {
    const registration = await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    const existing = await registration.pushManager.getSubscription()
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(await fetchPublicKey()) as BufferSource,
      }))
    await postSubscribe(subscription, schedule)
    return 'on'
  } catch {
    return 'off'
  }
}

export async function syncPush(schedule: PushSchedule) {
  const subscription = await currentSubscription()
  if (!subscription) return
  try {
    await postSubscribe(subscription, schedule)
  } catch {
    // The next app open retries the sync.
  }
}

export async function sendTestPush() {
  const subscription = await currentSubscription()
  if (!subscription) return false
  try {
    const response = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
    return response.ok
  } catch {
    return false
  }
}

export async function disablePush() {
  const subscription = await currentSubscription()
  if (!subscription) return
  try {
    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
  } catch {
    // Unsubscribing locally still stops delivery.
  }
  try {
    await subscription.unsubscribe()
  } catch {
    // Ignore: the browser may already have dropped it.
  }
}
