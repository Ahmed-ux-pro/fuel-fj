'use client'

import { useState } from 'react'
import { CloudUpload } from 'lucide-react'
import { createDataBackup } from '@/lib/storage'

const DEVICE_KEY = 'fuel:server-backup-key'

function getDeviceKey() {
  let key = localStorage.getItem(DEVICE_KEY)
  if (!key) {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    key = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
    localStorage.setItem(DEVICE_KEY, key)
  }
  return key
}

export function DataBackupCard() {
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)

  async function uploadBackup() {
    setSaving(true)
    setStatus('')
    try {
      const response = await fetch('/api/progress/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceKey: getDeviceKey(), backup: createDataBackup() }),
      })
      if (!response.ok) throw new Error('The server could not save your progress. Try again.')
      setStatus('Your progress was saved on the server for this browser.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save your progress. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="backup-heading" className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border">
      <div className="flex flex-col gap-1">
        <h2 id="backup-heading" className="text-sm font-medium text-foreground">Your progress</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Upload your profile and history to a server backup linked to this browser.
        </p>
      </div>
      <button
        type="button"
        onClick={() => void uploadBackup()}
        disabled={saving}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
      >
        <CloudUpload className="size-4" aria-hidden="true" />
        {saving ? 'Uploading…' : 'Upload progress'}
      </button>
      <p role="status" aria-live="polite" className="min-h-5 text-sm leading-relaxed text-muted-foreground">
        {status}
      </p>
    </section>
  )
}
