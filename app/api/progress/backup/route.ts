import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { appSettings } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MAX_BODY_BYTES = 5 * 1024 * 1024
const DEVICE_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Backup is too large' }, { status: 413 })
  }

  let raw: string
  let payload: unknown
  try {
    raw = await request.text()
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Backup is too large' }, { status: 413 })
    }
    payload = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  if (!isRecord(payload) || typeof payload.deviceKey !== 'string' || !DEVICE_KEY_PATTERN.test(payload.deviceKey)) {
    return NextResponse.json({ error: 'Invalid backup identity' }, { status: 400 })
  }

  const backup = payload.backup
  if (
    !isRecord(backup) || backup.version !== 1 || typeof backup.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(backup.exportedAt)) || !isRecord(backup.data) ||
    !isRecord(backup.data.profile) || !isRecord(backup.data.days) ||
    !isRecord(backup.data.reminders) || typeof backup.data.measuredAt !== 'string'
  ) {
    return NextResponse.json({ error: 'Invalid backup data' }, { status: 400 })
  }

  const keyHash = createHash('sha256').update(payload.deviceKey).digest('hex')
  await db
    .insert(appSettings)
    .values({ key: `progress-backup:${keyHash}`, value: JSON.stringify(backup) })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: JSON.stringify(backup) },
    })

  return NextResponse.json({ ok: true })
}
