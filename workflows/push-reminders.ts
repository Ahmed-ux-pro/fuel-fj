import { sleep } from 'workflow'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { deliverDueForSubscription } from '@/lib/push-deliver'
import { dueForSchedule, nextDueAt } from '@/lib/push-schedule'

// Reads the subscription and decides how long the loop should sleep. Returns
// null when there is nothing left to remind, which ends the run.
async function planNext(subscriptionId: string, generation: number) {
  'use step'
  const [subscription] = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.id, subscriptionId))
    .limit(1)
  if (!subscription || !subscription.enabled || subscription.generation !== generation) return null

  const now = new Date()
  const due = dueForSchedule(subscription.schedule, subscription.timezone, now)
  const fresh = due.filter((item) => !subscription.lastSent?.[item.key])
  if (fresh.length > 0) return { delayMs: 0 }

  const next = nextDueAt(subscription.schedule, subscription.timezone, now, subscription.lastSent ?? {})
  if (next === null) return null
  return { delayMs: next - now.getTime() }
}

async function deliver(subscriptionId: string, generation: number) {
  'use step'
  const [subscription] = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.id, subscriptionId))
    .limit(1)
  if (!subscription || !subscription.enabled || subscription.generation !== generation) {
    return { sent: 0, failed: 0, gone: true }
  }
  return deliverDueForSubscription(subscription)
}

// One durable loop per subscription: sleep until the next reminder is due,
// send it, repeat. The generation check lets a newer loop take over cleanly.
export async function pushRemindersWorkflow(subscriptionId: string, generation: number) {
  'use workflow'
  for (;;) {
    const plan = await planNext(subscriptionId, generation)
    if (!plan) return
    await sleep(Math.max(plan.delayMs, 1000))
    const result = await deliver(subscriptionId, generation)
    if (result.gone) return
    if (result.failed > 0) await sleep(60_000)
  }
}
