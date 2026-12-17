import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground text-balance">This page isn&apos;t on the menu</h1>
      <p className="leading-relaxed text-muted-foreground text-pretty">
        Fuel only has one page — your day. Head back and keep tracking.
      </p>
      <Link
        href="/"
        className="mt-2 flex h-12 items-center justify-center rounded-full bg-primary px-6 font-medium text-primary-foreground transition-transform active:scale-[0.98]"
      >
        Back to today
      </Link>
    </main>
  )
}
