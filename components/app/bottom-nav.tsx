'use client'

import { FlaskConical, House, UserRound, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Tab = 'today' | 'meals' | 'profile' | 'science'

const ITEMS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'today', label: 'Today', icon: House },
  { id: 'meals', label: 'Meals', icon: UtensilsCrossed },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'science', label: 'How', icon: FlaskConical },
]

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md px-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
    >
      <ul className="flex items-center justify-between gap-1 rounded-full border border-border bg-card/95 p-1.5 shadow-xl backdrop-blur">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <li key={id} className={cn('flex', active ? 'flex-[1.6]' : 'flex-1')}>
              <button
                type="button"
                onClick={() => onChange(id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-medium transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className={cn(!active && 'sr-only')}>{label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
