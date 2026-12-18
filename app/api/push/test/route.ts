import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { pushOperatorAuthError } from '@/lib/push-auth'
import { claimPushRateLimit } from '@/lib/push-security'
import { sendPush } from '@/lib/push-server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
  const authError = pushOperatorAuthError(request)
  if (authError) return authError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const endpoint = (body as { endpoint?: unknown }).endpoint
  if (typeof endpoint !== 'string' || endpoint.length < 12 || endpoint.length > 2048) {
    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  }

  const [subscription] = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, endpoint))
    .limit(1)
  if (!subscription) {
    return NextResponse.json({ error: 'Not subscribed' }, { status: 404 })
  }

  const cooldownSeconds = 60
  if (!(await claimPushRateLimit(2, cooldownSeconds))) {
    return NextResponse.json(
      { error: 'Test push rate limit reached' },
      { status: 429, headers: { 'Retry-After': String(cooldownSeconds) } },
    )
  }

  try {
    await sendPush(subscription, {
      title: 'Fuel test',
      body: 'Background reminders are working. You can close the app.',
      url: '/',
      tag: 'fuel-test',
    })
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id))
      return NextResponse.json({ error: 'Subscription expired' }, { status: 410 })
    }
    return NextResponse.json({ error: 'Could not send' }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
