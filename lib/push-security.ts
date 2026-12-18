import { lt } from 'drizzle-orm'
import { db } from './db'
import { cronRuns } from './db/schema'

export async function claimPushRateLimit(id: number, cooldownSeconds: number) {
  const now = new Date()
  const previousWindow = new Date(now.getTime() - cooldownSeconds * 1000)
  const claimed = await db
    .insert(cronRuns)
    .values({ id, lastRunAt: now })
    .onConflictDoUpdate({
      target: cronRuns.id,
      set: { lastRunAt: now },
      setWhere: lt(cronRuns.lastRunAt, previousWindow),
    })
    .returning({ id: cronRuns.id })

  return claimed.length > 0
}
