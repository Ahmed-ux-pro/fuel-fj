import { NextResponse } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { cronRuns, pushSubscriptions } from '@/lib/db/schema'
import { dueForSchedule, localNow } from '@/lib/push-schedule'
import { sendPush } from '@/lib/push-server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const THROTTLE_SECONDS = 50
const DAILY_KEY = /^\d{4}-\d{2}-\d{2}:/

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const header = request.headers.get('authorization')
    const query = new URL(request.url).searchParams.get('secret')
    const provided = header?.startsWith('Bearer ') ? header.slice(7) : query
    if (provided !== secret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  const claimed = await db
    .insert(cronRuns)
    .values({ id: 1, lastRunAt: new Date() })
    .onConflictDoUpdate({
      target: cronRuns.id,
      set: { lastRunAt: new Date() },
      setWhere: sql`${cronRuns.lastRunAt} < now() - interval '${sql.raw(String(THROTTLE_SECONDS))} seconds'`,
    })
    .returning({ lastRunAt: cronRuns.lastRunAt })

  if (claimed.length === 0) {
    return NextResponse.json({ skipped: 'recent run' })
  }

  const subscriptions = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.enabled, true))
  const now = new Date()
  let sent = 0
  let pruned = 0

  for (const subscription of subscriptions) {
    const due = dueForSchedule(subscription.schedule, subscription.timezone, now)
    const already = subscription.lastSent ?? {}
    const fresh = due.filter((item) => !already[item.key])
    if (fresh.length === 0) continue

    const today = localNow(subscription.timezone, now).date
    const nextSent: Record<string, true> = {}
    for (const [key, value] of Object.entries(already)) {
      if (!DAILY_KEY.test(key) || key.startsWith(today)) nextSent[key] = value
    }

    let gone = false
    for (const item of fresh) {
      try {
        await sendPush(subscription, { title: item.title, body: item.body, url: item.url, tag: item.tag })
        nextSent[item.key] = true
        sent += 1
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          gone = true
          break
        }
      }
    }

    if (gone) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id))
      pruned += 1
      continue
    }

    await db
      .update(pushSubscriptions)
      .set({ lastSent: nextSent, updatedAt: new Date() })
      .where(eq(pushSubscriptions.id, subscription.id))
  }

  return NextResponse.json({ checked: subscriptions.length, sent, pruned })
}
