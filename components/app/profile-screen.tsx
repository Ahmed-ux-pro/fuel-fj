'use client'

import { useState } from 'react'
import { ChevronLeft, Menu, X } from 'lucide-react'
import { ACTIVITY_LEVELS, CM_PER_IN, GOALS, LB_PER_KG, type ActivityLevel, type Goal, type Plan } from '@/lib/nutrition'
import { NumberField, Segmented } from '@/components/fitness/controls'
import { WeatherField } from '@/components/fitness/weather-field'
import type { DayLogs, ReminderSettings } from '@/lib/storage'
import type { PushStatus } from '@/lib/push'
import type { Num, ProfileState, UpdateProfile } from './fuel-app'
import { HistoryCalendar } from './history-calendar'
import { RemindersCard } from './reminders-card'
import { ScienceScreen } from './science-screen'

const round1 = (n: number) => Math.round(n * 10) / 10

export function ProfileScreen({
  profile,
  update,
  invalid,
  onDone,
  plan,
  days,
  todayKey,
  reminders,
  onRemindersChange,
  daysSinceMeasured,
  pushStatus,
  onEnablePush,
  onDisablePush,
  onSendTest,
}: {
  profile: ProfileState
  update: UpdateProfile
  invalid: boolean
  onDone?: () => void
  plan: Plan | null
  days: DayLogs
  todayKey: string
  reminders: ReminderSettings
  onRemindersChange: (next: ReminderSettings) => void
  daysSinceMeasured: number
  pushStatus: PushStatus
  onEnablePush: () => Promise<PushStatus>
  onDisablePush: () => Promise<void>
  onSendTest: () => Promise<boolean>
}) {
  const [panel, setPanel] = useState<'home' | 'details' | 'calculations'>(invalid ? 'details' : 'home')
  const [menuOpen, setMenuOpen] = useState(false)
  const { units, weightKg, heightCm } = profile
  const weightDisplay: Num = weightKg === '' ? '' : units === 'metric' ? weightKg : round1(weightKg * LB_PER_KG)
  const totalInches = heightCm === '' ? 0 : heightCm / CM_PER_IN
  const feet: Num = heightCm === '' ? '' : Math.floor(Math.round(totalInches) / 12)
  const inches: Num = heightCm === '' ? '' : Math.round(totalInches) % 12

  function setImperialHeight(nextFeet: Num, nextInches: Num) {
    if (nextFeet === '' && nextInches === '') return update('heightCm', '')
    const total = (Number(nextFeet) || 0) * 12 + (Number(nextInches) || 0)
    update('heightCm', round1(total * CM_PER_IN))
  }

  const backButton = (
    <button
      type="button"
      onClick={() => setPanel('home')}
      className="flex w-fit items-center gap-2 rounded-full px-1 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      Profile
    </button>
  )

  return (
    <div className="flex flex-col gap-5" aria-label="Your profile">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Profile</h1>
          <p className="leading-relaxed text-muted-foreground text-pretty">Your progress and access settings.</p>
        </div>
        <div className="relative shrink-0">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="profile-menu"
            aria-label={menuOpen ? 'Close profile menu' : 'Open profile menu'}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex size-11 items-center justify-center rounded-full bg-card text-foreground ring-1 ring-border hover:bg-secondary"
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
          {menuOpen && (
            <div id="profile-menu" className="absolute right-0 top-14 z-10 flex w-56 flex-col gap-1 rounded-2xl border border-border bg-card p-2 shadow-xl" role="menu" aria-label="Profile menu">
              <button type="button" role="menuitem" onClick={() => { setPanel('calculations'); setMenuOpen(false) }} disabled={!plan} className="rounded-xl px-3 py-3 text-left text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-50">
                View calculations
              </button>
              <button type="button" role="menuitem" onClick={() => { setPanel('details'); setMenuOpen(false) }} className="rounded-xl px-3 py-3 text-left text-sm font-medium text-foreground hover:bg-secondary">
                Body &amp; lifestyle
              </button>
            </div>
          )}
        </div>
      </header>

      {panel === 'calculations' && plan ? (
        <>
          {backButton}
          <ScienceScreen plan={plan} profile={profile} />
        </>
      ) : panel === 'details' ? (
        <>
          {backButton}
          <form onSubmit={(event) => { event.preventDefault(); onDone?.() }} className="flex flex-col gap-5" aria-label="Body and lifestyle settings">
            <Card title="Body">
              <p className="-mt-2 text-xs text-muted-foreground">
                {daysSinceMeasured === 0 ? 'Measurements updated today' : `Measurements updated ${daysSinceMeasured} day${daysSinceMeasured === 1 ? '' : 's'} ago`}
              </p>
              <Segmented
                legend="Units"
                name="units"
                value={units}
                onChange={(v) => update('units', v)}
                options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / ft' }]}
              />
              <div className="grid grid-cols-2 gap-4">
                <Segmented legend="Sex" name="sex" value={profile.sex} onChange={(v) => update('sex', v)} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
                <NumberField label="Age" unit="yrs" value={profile.age} onChange={(v) => update('age', v)} min={14} max={100} />
              </div>
              {units === 'metric' ? (
                <div className="grid grid-cols-2 gap-4">
                  <NumberField label="Weight" unit="kg" value={weightKg} onChange={(v) => update('weightKg', v)} min={30} max={300} step={0.1} />
                  <NumberField label="Height" unit="cm" value={heightCm} onChange={(v) => update('heightCm', v)} min={120} max={230} />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  <NumberField label="Weight" unit="lb" value={weightDisplay} onChange={(v) => update('weightKg', v === '' ? '' : round1(v / LB_PER_KG))} min={66} max={660} step={0.1} />
                  <NumberField label="Feet" unit="ft" value={feet} onChange={(v) => setImperialHeight(v, inches)} min={4} max={7} />
                  <NumberField label="Inches" unit="in" value={inches} onChange={(v) => setImperialHeight(feet, v)} min={0} max={11} />
                </div>
              )}
              {invalid && <p className="rounded-2xl bg-secondary p-3 text-sm leading-relaxed text-foreground" role="alert">Enter an age of 14–100, a weight of 30–300 kg (66–660 lb) and a height of 120–230 cm (4′–7′6″) to see your plan.</p>}
            </Card>
            <Card title="Lifestyle">
              <Segmented legend="Activity level" name="activity" value={profile.activity} onChange={(v) => update('activity', v)} columns="grid-cols-1" options={(Object.keys(ACTIVITY_LEVELS) as ActivityLevel[]).map((key) => ({ value: key, label: ACTIVITY_LEVELS[key].label, hint: ACTIVITY_LEVELS[key].description }))} />
              <Segmented legend="Goal" name="goal" value={profile.goal} onChange={(v) => update('goal', v)} options={(Object.keys(GOALS) as Goal[]).map((key) => ({ value: key, label: GOALS[key].label }))} />
              <NumberField label="Exercise today" unit="min" value={profile.exerciseMinutes} onChange={(v) => update('exerciseMinutes', v)} min={0} max={600} step={5} />
            </Card>
            {onDone && <button type="submit" className="h-12 rounded-full bg-primary font-medium text-primary-foreground transition-transform active:scale-[0.98]">See my fuel</button>}
          </form>
        </>
      ) : (
        <>
          <HistoryCalendar days={days} todayKey={todayKey} />
          <Card title="Access & permissions">
            <WeatherField
              climate={profile.climate}
              humid={profile.humid}
              onClimateChange={(v) => update('climate', v)}
              onHumidChange={(v) => update('humid', v)}
            />
          </Card>
          <RemindersCard
            reminders={reminders}
            onChange={onRemindersChange}
            daysSinceMeasured={daysSinceMeasured}
            pushStatus={pushStatus}
            onEnablePush={onEnablePush}
            onDisablePush={onDisablePush}
            onSendTest={onSendTest}
          />
        </>
      )}
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-card p-5 ring-1 ring-border">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  )
}
