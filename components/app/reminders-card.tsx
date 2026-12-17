'use client'

import { useId, useState, useSyncExternalStore } from 'react'
import { Bell, BellOff, CalendarClock } from 'lucide-react'
import type { MealId } from '@/lib/nutrition'
import { notificationPermission, requestNotifications, showReminder, type Permission } from '@/lib/reminders'
import type { PushStatus } from '@/lib/push'
import { MEASURE_EVERY_DAYS, type ReminderSettings } from '@/lib/storage'
import { Segmented } from '@/components/fitness/controls'
import { cn } from '@/lib/utils'

const MEAL_LABELS: Record<MealId, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' }

const subscribe = () => () => {}

export function RemindersCard({
  reminders,
  onChange,
  daysSinceMeasured,
  pushStatus,
  onEnablePush,
  onDisablePush,
  onSendTest,
}: {
  reminders: ReminderSettings
  onChange: (next: ReminderSettings) => void
  daysSinceMeasured: number
  pushStatus: PushStatus
  onEnablePush: () => Promise<PushStatus>
  onDisablePush: () => Promise<void>
  onSendTest: () => Promise<boolean>
}) {
  const initialPermission = useSyncExternalStore<Permission>(subscribe, notificationPermission, () => 'default')
  const [permission, setPermission] = useState<Permission | null>(null)
  const [testState, setTestState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const perm = permission ?? initialPermission
  const set = <K extends keyof ReminderSettings>(key: K, value: ReminderSettings[K]) => onChange({ ...reminders, [key]: value })
  const nextIn = Math.max(0, MEASURE_EVERY_DAYS - daysSinceMeasured)
  const backgroundOn = pushStatus === 'on' && reminders.enabled

  async function sendTest() {
    setTestState('sending')
    const ok = await onSendTest()
    setTestState(ok ? 'sent' : 'failed')
    window.setTimeout(() => setTestState('idle'), 4000)
  }

  async function toggle() {
    if (reminders.enabled) return set('enabled', false)
    const result = await requestNotifications()
    setPermission(result)
    if (result === 'granted') {
      onChange({ ...reminders, enabled: true })
      await onEnablePush()
      showReminder('Reminders are on', 'You will get meal, water and monthly check-in reminders.', 'fuel-test')
    }
  }

  return (
    <section aria-labelledby="reminders-heading" className="flex flex-col gap-5 rounded-3xl bg-card p-5 ring-1 ring-border">
      <h2 id="reminders-heading" className="text-sm font-medium text-muted-foreground">
        Reminders
      </h2>

      <button
        type="button"
        role="switch"
        aria-checked={reminders.enabled}
        onClick={toggle}
        disabled={perm === 'unsupported'}
        className="flex items-center gap-3 text-left disabled:opacity-60"
      >
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            reminders.enabled ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
          )}
        >
          {reminders.enabled ? <Bell className="size-5" aria-hidden="true" /> : <BellOff className="size-5" aria-hidden="true" />}
        </span>
        <span className="flex flex-1 flex-col">
          <span className="font-medium text-foreground">Daily notifications</span>
          <span className="text-sm text-muted-foreground">Meals and water</span>
        </span>
        <span className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', reminders.enabled ? 'bg-primary' : 'bg-input')}>
          <span
            className={cn('absolute top-1 size-5 rounded-full bg-card transition-all', reminders.enabled ? 'left-6' : 'left-1')}
            aria-hidden="true"
          />
        </span>
      </button>
      {perm === 'denied' && (
        <p role="alert" className="rounded-2xl bg-secondary p-3 text-sm leading-relaxed text-foreground">
          Notifications are blocked. Allow them for this app in your phone&apos;s settings, then try again.
        </p>
      )}
      {perm === 'unsupported' && (
        <p className="rounded-2xl bg-secondary p-3 text-sm leading-relaxed text-foreground">
          This browser can&apos;t show notifications. On iPhone, add Fuel to your Home Screen first.
        </p>
      )}

      <div className="flex items-start gap-3 rounded-2xl bg-secondary p-3">
        <Bell className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
        <div className="flex flex-1 flex-col gap-1">
          <p className="text-sm font-medium text-foreground">
            {backgroundOn ? 'Background reminders on' : 'Background reminders'}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {backgroundOn
              ? 'Fuel notifies you even when the app is closed.'
              : pushStatus === 'blocked'
                ? 'Needs notification permission.'
                : pushStatus === 'unsupported'
                  ? 'On iPhone, add Fuel to your Home Screen to get reminders while it is closed.'
                  : 'Get meal and water reminders while Fuel is closed.'}
          </p>
          <span role="status" aria-live="polite" className="sr-only">
            {testState === 'sent' ? 'Test notification sent.' : testState === 'failed' ? 'Test notification failed.' : ''}
          </span>
          {backgroundOn ? (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => void sendTest()}
                disabled={testState === 'sending'}
                className="text-sm font-medium text-accent underline-offset-4 hover:underline disabled:opacity-60"
              >
                {testState === 'sending'
                  ? 'Sending…'
                  : testState === 'sent'
                    ? 'Sent'
                    : testState === 'failed'
                      ? 'Try again'
                      : 'Send test'}
              </button>
              <button
                type="button"
                onClick={() => void onDisablePush()}
                className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
              >
                Turn off
              </button>
            </div>
          ) : pushStatus === 'off' || pushStatus === 'on' ? (
            <button
              type="button"
              onClick={async () => {
                const status = await onEnablePush()
                if (status === 'on' && !reminders.enabled) onChange({ ...reminders, enabled: true })
              }}
              className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              Turn on
            </button>
          ) : null}
        </div>
      </div>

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

      <div className="flex items-start gap-3 rounded-2xl bg-secondary p-3">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-sm leading-relaxed text-foreground">
          <span className="font-medium">Monthly check-in</span>
          {` — a separate reminder to update your weight, height and age every ${MEASURE_EVERY_DAYS} days. `}
          <span className="text-muted-foreground">{nextIn === 0 ? 'Due now.' : `Next in ${nextIn} day${nextIn === 1 ? '' : 's'}.`}</span>
        </p>
      </div>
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
