import { eq } from 'drizzle-orm'
import { getRun, start } from 'workflow/api'
import { db } from './db'
import { pushSubscriptions } from './db/schema'
import { pushRemindersWorkflow } from '@/workflows/push-reminders'

// Keeps exactly one reminder loop running per subscription. A live loop is
// woken so it re-plans with the new schedule; a finished or missing one is
// replaced by a fresh run with a higher generation.
export async function ensurePushLoop(subscriptionId: string): Promise<'alive' | 'started' | 'skipped'> {
  const [row] = await db
    .select({
      id: pushSubscriptions.id,
      enabled: pushSubscriptions.enabled,
      generation: pushSubscriptions.generation,
      runId: pushSubscriptions.runId,
    })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.id, subscriptionId))
    .limit(1)

  if (!row || !row.enabled) return 'skipped'

  if (row.runId) {
    try {
      const run = getRun(row.runId)
      const status = await run.status
      if (status === 'pending' || status === 'running') {
        await run.wakeUp()
        return 'alive'
      }
    } catch {
      // The run is gone; start a fresh loop below.
    }
  }

  const generation = row.generation + 1
  await db.update(pushSubscriptions).set({ generation }).where(eq(pushSubscriptions.id, row.id))
  const run = await start(pushRemindersWorkflow, [row.id, generation], { runtime: 'quickjs' })
  await db.update(pushSubscriptions).set({ runId: run.runId }).where(eq(pushSubscriptions.id, row.id))
  return 'started'
}
