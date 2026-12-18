import { NextResponse } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { cronRuns, pushSubscriptions } from '@/lib/db/schema'
import { deliverDueForSubscription } from '@/lib/push-deliver'
import { ensurePushLoop } from '@/lib/push-loop'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const THROTTLE_SECONDS = 50
const MAX_PER_RUN = 100

// Safety net for the durable reminder loops: delivers anything already due and
// restarts a loop whose run has finished or failed. Safe to call at any time.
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

  const subscriptions = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.enabled, true))
    .limit(MAX_PER_RUN)

  let sent = 0
  let pruned = 0
  let repaired = 0

  for (const subscription of subscriptions) {
    const result = await deliverDueForSubscription(subscription)
    sent += result.sent
    if (result.gone) {
      pruned += 1
      continue
    }
    try {
      if ((await ensurePushLoop(subscription.id)) === 'started') repaired += 1
    } catch {
      // Try again on the next run.
    }
  }

  return NextResponse.json({ checked: subscriptions.length, sent, pruned, repaired })
}
