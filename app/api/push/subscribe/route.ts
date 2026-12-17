import { NextResponse } from 'next/server'
import { count, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { sanitizeSchedule } from '@/lib/push-schedule'
import { ensurePushLoop } from '@/lib/push-loop'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MAX_SUBSCRIPTIONS = 50_000

const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
]

function isString(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max
}

// Only real push services may be stored: the cron worker POSTs to this URL,
// so an arbitrary host would turn it into a request forgery proxy.
function isPushEndpoint(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    return PUSH_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`)) || host.endsWith('.notify.windows.com')
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const payload = body as {
    subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
    timezone?: unknown
    schedule?: unknown
  }

  const endpoint = payload.subscription?.endpoint
  const p256dh = payload.subscription?.keys?.p256dh
  const auth = payload.subscription?.keys?.auth

  if (!isString(endpoint, 12, 2048) || !isPushEndpoint(endpoint)) {
    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  }
  if (!isString(p256dh, 20, 200) || !isString(auth, 8, 100)) {
    return NextResponse.json({ error: 'Invalid keys' }, { status: 400 })
  }

  const timezone = isString(payload.timezone, 1, 64) ? payload.timezone : 'UTC'
  const schedule = sanitizeSchedule(payload.schedule)

  const existing = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, endpoint))
    .limit(1)

  if (existing.length === 0) {
    const [row] = await db.select({ total: count() }).from(pushSubscriptions)
    if ((row?.total ?? 0) >= MAX_SUBSCRIPTIONS) {
      return NextResponse.json({ error: 'Too many subscriptions' }, { status: 429 })
    }
  }

  const [saved] = await db
    .insert(pushSubscriptions)
    .values({ endpoint, p256dh, auth, timezone, schedule, enabled: true, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { p256dh, auth, timezone, schedule, enabled: true, updatedAt: new Date() },
    })
    .returning({ id: pushSubscriptions.id })

  if (saved) {
    try {
      await ensurePushLoop(saved.id)
    } catch (error) {
      // The subscription is saved; the daily cron repairs a missing loop.
      console.error('Could not start the reminder loop', error)
    }
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const endpoint = (body as { endpoint?: unknown }).endpoint
  if (!isString(endpoint, 12, 2048)) {
    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  }

  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint))
  return NextResponse.json({ ok: true })
}
