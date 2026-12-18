import { NextResponse } from 'next/server'
import { getVapidKeys } from '@/lib/push-server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  try {
    const { publicKey } = await getVapidKeys()
    return NextResponse.json({ publicKey }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Push is not configured' }, { status: 503 })
  }
}
