'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { createDataBackup } from '@/lib/storage'

export function DataBackupCard() {
  const [status, setStatus] = useState('')

  function downloadBackup() {
    const backup = createDataBackup()
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `fuel-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Backup downloaded to this device.')
  }

  return (
    <section aria-labelledby="backup-heading" className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border">
      <div className="flex flex-col gap-1">
        <h2 id="backup-heading" className="text-sm font-medium text-foreground">Your data</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Save a backup before changing browsers or clearing this device.
        </p>
      </div>
      <button
        type="button"
        onClick={downloadBackup}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Download className="size-4" aria-hidden="true" />
        Download backup
      </button>
      <p role="status" aria-live="polite" className="min-h-5 text-sm leading-relaxed text-muted-foreground">
        {status}
      </p>
    </section>
  )
}
