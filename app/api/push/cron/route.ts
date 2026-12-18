import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { pushOperatorAuthError } from '@/lib/push-auth'
import { claimPushRateLimit } from '@/lib/push-security'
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
  const authError = pushOperatorAuthError(request)
  if (authError) return authError

  if (!(await claimPushRateLimit(1, THROTTLE_SECONDS))) {
    return NextResponse.json({ skipped: 'recent run' }, { status: 429, headers: { 'Retry-After': String(THROTTLE_SECONDS) } })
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
