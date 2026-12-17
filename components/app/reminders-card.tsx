'use client'

import { useId, useState, useSyncExternalStore } from 'react'
import { Bell, BellOff } from 'lucide-react'
import type { MealId } from '@/lib/nutrition'
import { notificationPermission, type Permission } from '@/lib/reminders'
import type { PushStatus } from '@/lib/push'
import type { ReminderSettings } from '@/lib/storage'
import { Segmented } from '@/components/fitness/controls'
import { cn } from '@/lib/utils'

const MEAL_LABELS: Record<MealId, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' }

const subscribe = () => () => {}

export function RemindersCard({
  reminders,
  onChange,
  pushStatus,
  onEnablePush,
  onDisablePush,
}: {
  reminders: ReminderSettings
  onChange: (next: ReminderSettings) => void
  pushStatus: PushStatus
  onEnablePush: () => Promise<PushStatus>
  onDisablePush: () => Promise<void>
}) {
  const initialPermission = useSyncExternalStore<Permission>(subscribe, notificationPermission, () => 'default')
  const [permission, setPermission] = useState<Permission | null>(null)
  const perm = permission ?? initialPermission
  const set = <K extends keyof ReminderSettings>(key: K, value: ReminderSettings[K]) => onChange({ ...reminders, [key]: value })
  const backgroundOn = pushStatus === 'on' && reminders.enabled
  const [pushError, setPushError] = useState('')

  async function toggle() {
    setPushError('')
    if (backgroundOn) {
      onChange({ ...reminders, enabled: false })
      await onDisablePush()
      return
    }
    const result = await onEnablePush()
    setPermission(result === 'blocked' ? 'denied' : result === 'unsupported' ? 'unsupported' : 'granted')
    if (result !== 'on') {
      setPushError('Push notifications could not be enabled. Check notification permission and try again.')
      return
    }
    onChange({ ...reminders, enabled: true })
  }

  return (
    <section aria-labelledby="reminders-heading" className="flex flex-col gap-5 rounded-3xl bg-card p-5 ring-1 ring-border">
      <h2 id="reminders-heading" className="text-sm font-medium text-muted-foreground">
        Reminders
      </h2>

      <button
        type="button"
        role="switch"
        aria-checked={backgroundOn}
        onClick={toggle}
        disabled={perm === 'unsupported'}
        className="flex items-center gap-3 text-left disabled:opacity-60"
      >
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            backgroundOn ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
          )}
        >
          {reminders.enabled ? <Bell className="size-5" aria-hidden="true" /> : <BellOff className="size-5" aria-hidden="true" />}
        </span>
        <span className="flex flex-1 flex-col">
          <span className="font-medium text-foreground">Push notifications</span>
          <span className="text-sm text-muted-foreground">Daily meal and water reminders</span>
        </span>
        <span className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', backgroundOn ? 'bg-primary' : 'bg-input')}>
          <span
            className={cn('absolute top-1 size-5 rounded-full bg-card transition-all', reminders.enabled ? 'left-6' : 'left-1')}
            aria-hidden="true"
          />
        </span>
      </button>
      {perm === 'denied' && (
        <p role="alert" className="rounded-2xl bg-secondary p-3 text-sm leading-relaxed text-foreground">
          Notifications are blocked. Allow them for Fuel in your browser or device settings, then try again.
        </p>
      )}
      {perm === 'unsupported' && (
        <p className="rounded-2xl bg-secondary p-3 text-sm leading-relaxed text-foreground">
          This browser can&apos;t show notifications. On iPhone, add Fuel to your Home Screen first.
        </p>
      )}

      {pushError && <p role="alert" className="text-sm text-destructive">{pushError}</p>}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-foreground">Meal times</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(MEAL_LABELS) as MealId[]).map((id) => (
            <TimeField
              key={id}
              label={MEAL_LABELS[id]}
              value={reminders.mealTimes[id]}
              onChange={(v) => set('mealTimes', { ...reminders.mealTimes, [id]: v })}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className={cn('flex flex-col gap-3', !reminders.water && 'opacity-60')}>
        <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium text-foreground">
          Water reminders
        </legend>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={reminders.water}
            onChange={(e) => set('water', e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          Remind me to drink water
        </label>
        <Segmented
          legend="Every"
          name="water-every"
          value={String(reminders.waterEveryMin)}
          onChange={(v) => set('waterEveryMin', Number(v))}
          options={[
            { value: '60', label: '1 h' },
            { value: '90', label: '1.5 h' },
            { value: '120', label: '2 h' },
          ]}
        />
        <div className="grid grid-cols-2 gap-2">
          <TimeField label="From" value={reminders.waterFrom} onChange={(v) => set('waterFrom', v)} />
          <TimeField label="Until" value={reminders.waterTo} onChange={(v) => set('waterTo', v)} />
        </div>
      </fieldset>

    </section>
  )
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="time"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="w-full min-w-0 rounded-lg border border-input bg-card px-2.5 py-2 font-mono text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  )
}
