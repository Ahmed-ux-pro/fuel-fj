'use client'

import { useState } from 'react'
import { CloudDownload, CloudUpload } from 'lucide-react'
import { createDataBackup, restoreDataBackup } from '@/lib/storage'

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
  const [restoring, setRestoring] = useState(false)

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

  async function restoreBackup() {
    if (!window.confirm('Restore the server backup? This will replace the progress currently stored in this browser.')) return

    setRestoring(true)
    setStatus('')
    try {
      const response = await fetch('/api/progress/backup', {
        headers: { 'x-backup-device-key': getDeviceKey() },
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'The server could not load your backup.')
      restoreDataBackup(result.backup)
      window.location.reload()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not restore your progress. Check your connection and try again.')
    } finally {
      setRestoring(false)
    }
  }

  return (
    <section aria-labelledby="backup-heading" className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border">
      <div className="flex flex-col gap-1">
        <h2 id="backup-heading" className="text-sm font-medium text-foreground">Your progress</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Back up this browser&apos;s profile and history to the server, or restore its most recent backup.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => void uploadBackup()}
          disabled={saving || restoring}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          <CloudUpload className="size-4" aria-hidden="true" />
          {saving ? 'Uploading…' : 'Upload progress'}
        </button>
        <button
          type="button"
          onClick={() => void restoreBackup()}
          disabled={saving || restoring}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          <CloudDownload className="size-4" aria-hidden="true" />
          {restoring ? 'Restoring…' : 'Restore backup'}
        </button>
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm leading-relaxed text-muted-foreground">
        {status}
      </p>
    </section>
  )
}
