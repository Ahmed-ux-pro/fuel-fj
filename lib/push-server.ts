import { generateVAPIDKeys, sendNotification, setVapidDetails } from 'web-push'
import { db } from './db'
import { appSettings } from './db/schema'

const PUBLIC_KEY = 'vapid_public_key'
const PRIVATE_KEY = 'vapid_private_key'
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:hello@fuel.app'

let cached: { publicKey: string; privateKey: string } | null = null
let configured = false

export async function getVapidKeys() {
  if (cached) return cached

  const rows = await db.select().from(appSettings)
  let publicKey = rows.find((row) => row.key === PUBLIC_KEY)?.value
  let privateKey = rows.find((row) => row.key === PRIVATE_KEY)?.value

  if (!publicKey || !privateKey) {
    const generated = generateVAPIDKeys()
    await db
      .insert(appSettings)
      .values([
        { key: PUBLIC_KEY, value: generated.publicKey },
        { key: PRIVATE_KEY, value: generated.privateKey },
      ])
      .onConflictDoNothing()
    const fresh = await db.select().from(appSettings)
    publicKey = fresh.find((row) => row.key === PUBLIC_KEY)?.value
    privateKey = fresh.find((row) => row.key === PRIVATE_KEY)?.value
  }

  if (!publicKey || !privateKey) throw new Error('VAPID keys unavailable')
  cached = { publicKey, privateKey }
  return cached
}

export async function sendPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: { title: string; body: string; url: string; tag: string },
) {
  const keys = await getVapidKeys()
  if (!configured) {
    setVapidDetails(SUBJECT, keys.publicKey, keys.privateKey)
    configured = true
  }
  return sendNotification(
    { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
    JSON.stringify(payload),
    // Keep a queued reminder for an hour so a device that is briefly offline still gets it.
    { TTL: 3600 },
  )
}
