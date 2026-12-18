import { eq } from 'drizzle-orm'
import { db } from './db'
import { pushSubscriptions } from './db/schema'
import { dueForSchedule, localNow } from './push-schedule'
import { sendPush } from './push-server'

const DAILY_KEY = /^\d{4}-\d{2}-\d{2}:/

export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect

export interface DeliveryResult {
  sent: number
  failed: number
  gone: boolean
}

// Sends every reminder that is due for one subscription and records what was
// sent, so a retry or a second loop never delivers the same reminder twice.
export async function deliverDueForSubscription(subscription: PushSubscriptionRow): Promise<DeliveryResult> {
  const due = dueForSchedule(subscription.schedule, subscription.timezone, new Date())
  const already = subscription.lastSent ?? {}
  const fresh = due.filter((item) => !already[item.key])
  if (fresh.length === 0) return { sent: 0, failed: 0, gone: false }

  const today = localNow(subscription.timezone).date
  const nextSent: Record<string, true> = {}
  for (const [key, value] of Object.entries(already)) {
    if (!DAILY_KEY.test(key) || key.startsWith(today)) nextSent[key] = value
  }

  let sent = 0
  let failed = 0
  for (const item of fresh) {
    try {
      // Same tag as the in-app reminder, so a push replaces it instead of stacking a duplicate.
      await sendPush(subscription, { title: item.title, body: item.body, url: item.url, tag: item.key })
      nextSent[item.key] = true
      sent += 1
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id))
        return { sent, failed, gone: true }
      }
      failed += 1
    }
  }

  await db
    .update(pushSubscriptions)
    .set({ lastSent: nextSent, updatedAt: new Date() })
    .where(eq(pushSubscriptions.id, subscription.id))

  return { sent, failed, gone: false }
}
