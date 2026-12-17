'use client'

import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { createDataBackup, restoreDataBackup } from '@/lib/storage'

const MAX_BACKUP_BYTES = 12 * 1024 * 1024

export function DataBackupCard() {
  const fileInput = useRef<HTMLInputElement>(null)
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

  async function importBackup(file?: File) {
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) {
      setStatus('This backup is too large to import.')
      return
    }

    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!window.confirm('Restore this backup? It will replace the Fuel data currently saved on this device.')) return
      restoreDataBackup(parsed)
      setStatus('Backup restored. Reloading Fuel…')
      window.setTimeout(() => window.location.reload(), 1200)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read this backup.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <section aria-labelledby="backup-heading" className="flex flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-border">
      <div className="flex flex-col gap-1">
        <h2 id="backup-heading" className="text-sm font-medium text-foreground">Your data</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Save a backup before changing browsers or clearing this device.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadBackup}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Download className="size-4" aria-hidden="true" />
          Export backup
        </button>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-secondary px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Upload className="size-4" aria-hidden="true" />
          Import backup
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Choose a Fuel JSON backup to restore"
          className="sr-only"
          onChange={(event) => void importBackup(event.target.files?.[0])}
        />
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm leading-relaxed text-muted-foreground">
        {status}
      </p>
    </section>
  )
}
