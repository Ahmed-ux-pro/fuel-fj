'use client'

import { RotateCcw } from 'lucide-react'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-mono text-sm text-muted-foreground">Something broke</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground text-balance">Fuel hit an unexpected error</h1>
      <p className="leading-relaxed text-muted-foreground text-pretty">
        Your saved meals and water are still on this device. Reload the app to pick up where you left off.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-medium text-primary-foreground transition-transform active:scale-[0.98]"
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        Try again
      </button>
    </main>
  )
}
