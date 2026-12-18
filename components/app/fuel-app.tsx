'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { WifiOff } from 'lucide-react'
import {
  calculatePlan,
  splitMeals,
  type ActivityLevel,
  type Climate,
  type Goal,
  type MealId,
  type Plan,
  type Sex,
  type UnitSystem,
} from '@/lib/nutrition'
import {
  DEFAULT_REMINDERS,
  EMPTY_DAY,
  KEYS,
  MEASURE_EVERY_DAYS,
  dateKey,
  dayTotals,
  formatTime,
  guessSlot,
  pruneDays,
  readJSON,
  writeJSON,
  type CustomMeal,
  type DayLog,
  type DayLogs,
  type DayTarget,
  type ReminderSettings,
} from '@/lib/storage'
import { dueReminders, fireDue, registerWorker } from '@/lib/reminders'
import { disablePush, enablePush, pushStatus, sendTestPush, syncPush, type PushStatus } from '@/lib/push'
import type { PushSchedule } from '@/lib/push-types'
import { BottomNav, type Tab } from './bottom-nav'
import { TodayScreen } from './today-screen'
import { ProfileScreen } from './profile-screen'
import { AddMealSheet } from './add-meal-sheet'
import { ExerciseScreen } from './exercise-screen'
import { normalizeWorkouts, summarizeWorkouts } from '@/lib/training'
import type { WorkoutSession } from '@/lib/storage'

export type Num = number | ''

export interface ProfileState {
  units: UnitSystem
  sex: Sex
  age: Num
  weightKg: Num
  heightCm: Num
  activity: ActivityLevel
  goal: Goal
  exerciseMinutes: Num
  climate: Climate
  humid: boolean
  creatine: boolean
  supplementFuelKcal: Num
}

export type UpdateProfile = <K extends keyof ProfileState>(key: K, value: ProfileState[K]) => void

const DEFAULT_PROFILE: ProfileState = {
  units: 'metric',
  sex: 'male',
  age: 30,
  weightKg: 75,
  heightCm: 178,
  activity: 'moderate',
  goal: 'maintain',
  exerciseMinutes: 45,
  climate: 'mild',
  humid: false,
  creatine: false,
  supplementFuelKcal: 0,
}

const MEASUREMENT_KEYS: (keyof ProfileState)[] = ['age', 'weightKg', 'heightCm']
const DAY_MS = 86_400_000

function toPlan(p: ProfileState, workoutSummary: ReturnType<typeof summarizeWorkouts>): Plan | null {
  const valid =
    typeof p.age === 'number' && p.age >= 14 && p.age <= 100 &&
    typeof p.weightKg === 'number' && p.weightKg >= 30 && p.weightKg <= 300 &&
    typeof p.heightCm === 'number' && p.heightCm >= 120 && p.heightCm <= 230
  if (!valid) return null
  return calculatePlan({
    sex: p.sex,
    age: p.age as number,
    weightKg: p.weightKg as number,
    heightCm: p.heightCm as number,
    activity: p.activity,
    goal: p.goal,
    exerciseMinutes: workoutSummary.todaySessions.length
      ? workoutSummary.todayMinutes
      : typeof p.exerciseMinutes === 'number' ? Math.max(0, p.exerciseMinutes) : 0,
    exerciseIntensityFactor: workoutSummary.intensityFactor,
    workoutFuelKcal: workoutSummary.todayFuelKcal,
    supplementFuelKcal: typeof p.supplementFuelKcal === 'number' ? Math.max(0, p.supplementFuelKcal) : 0,
    climate: p.climate,
    humid: p.humid,
  })
}

function sameTarget(a: DayTarget | undefined, b: DayTarget) {
  return !!a && a.kcal === b.kcal && a.protein === b.protein && a.carbs === b.carbs && a.fat === b.fat && a.waterMl === b.waterMl
}

export function FuelApp() {
  const [hydrated, setHydrated] = useState(false)
  const [tab, setTab] = useState<Tab>('fuel')
  const [profile, setProfile] = useState<ProfileState>(DEFAULT_PROFILE)
  const [days, setDays] = useState<DayLogs>({})
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([])
  const [reminders, setReminders] = useState<ReminderSettings>(DEFAULT_REMINDERS)
  const [measuredAt, setMeasuredAt] = useState<string>('')
  const [now, setNow] = useState(() => new Date())
  const [sheetSlot, setSheetSlot] = useState<MealId | null>(null)
  const [storageFull, setStorageFull] = useState(false)
  const [push, setPush] = useState<PushStatus>('off')
  const [online, setOnline] = useState(true)

  useEffect(() => {
    const storedReminders = readJSON<Partial<ReminderSettings>>(KEYS.reminders, {})
    const storedProfile = readJSON<Partial<ProfileState>>(KEYS.profile, {}) || {}
    const storedWorkouts = readJSON<unknown>(KEYS.workouts, [])
    setProfile({
      ...DEFAULT_PROFILE,
      ...storedProfile,
      creatine: typeof storedProfile.creatine === 'boolean' ? storedProfile.creatine : false,
      supplementFuelKcal: typeof storedProfile.supplementFuelKcal === 'number' ? Math.max(0, Math.min(1000, storedProfile.supplementFuelKcal)) : 0,
    })
    setWorkouts(normalizeWorkouts(storedWorkouts))
    setDays(readJSON<DayLogs>(KEYS.days, {}))
    setReminders({
      ...DEFAULT_REMINDERS,
      ...storedReminders,
      mealTimes: { ...DEFAULT_REMINDERS.mealTimes, ...storedReminders.mealTimes },
    })
    setMeasuredAt(readJSON<string>(KEYS.measuredAt, '') || new Date().toISOString())
    const requested = new URLSearchParams(window.location.search).get('tab')
    if (requested === 'profile') setTab('profile')
    else if (requested === 'exercise') setTab('exercise')
    else if (requested && ['fuel', 'today', 'meals'].includes(requested)) setTab('fuel')
    registerWorker()
      .then(() => pushStatus())
      .then(setPush)
      .catch(() => {})
    setHydrated(true)
  }, [])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(() => {
    if (hydrated) writeJSON(KEYS.profile, profile)
  }, [hydrated, profile])
  useEffect(() => {
    if (hydrated) writeJSON(KEYS.reminders, reminders)
  }, [hydrated, reminders])
  useEffect(() => {
    if (hydrated && measuredAt) writeJSON(KEYS.measuredAt, measuredAt)
  }, [hydrated, measuredAt])
  useEffect(() => {
    if (!hydrated) return
    const daysSaved = writeJSON(KEYS.days, pruneDays(days))
    const workoutsSaved = writeJSON(KEYS.workouts, workouts.slice(0, 500))
    setStorageFull(!daysSaved || !workoutsSaved)
  }, [hydrated, days, workouts])

  const todayKey = dateKey(now)
  const workoutSummary = useMemo(
    () => summarizeWorkouts(workouts, typeof profile.weightKg === 'number' ? profile.weightKg : 75, now),
    [workouts, profile.weightKg, now],
  )
  const plan = useMemo(() => toPlan(profile, workoutSummary), [profile, workoutSummary])
  const meals = useMemo(
    () => (plan ? splitMeals(plan).map((m) => ({ ...m, time: formatTime(reminders.mealTimes[m.id]) })) : []),
    [plan, reminders.mealTimes],
  )
  const target = useMemo<DayTarget | undefined>(
    () =>
      plan
        ? { kcal: plan.target, protein: plan.protein.grams, carbs: plan.carbs.grams, fat: plan.fat.grams, waterMl: plan.water.totalMl }
        : undefined,
    [plan],
  )

  useEffect(() => {
    if (!hydrated || !target) return
    setDays((prev) => {
      const cur = prev[todayKey] ?? EMPTY_DAY
      return sameTarget(cur.target, target) ? prev : { ...prev, [todayKey]: { ...cur, target } }
    })
  }, [hydrated, target, todayKey])

  const todayLog = days[todayKey] ?? EMPTY_DAY
  const totals = dayTotals({ ...todayLog, target })
  const measuredTime = measuredAt ? new Date(measuredAt).getTime() : Number.NaN
  const daysSinceMeasured = Number.isFinite(measuredTime)
    ? Math.max(0, Math.floor((now.getTime() - measuredTime) / DAY_MS))
    : 0
  const measurementDue = daysSinceMeasured >= MEASURE_EVERY_DAYS
  const measureDueAt = Number.isFinite(measuredTime)
    ? dateKey(new Date(measuredTime + MEASURE_EVERY_DAYS * DAY_MS))
    : todayKey

  const schedule = useMemo<PushSchedule>(
    () => ({
      enabled: reminders.enabled,
      mealTimes: reminders.mealTimes,
      water: reminders.water,
      waterEveryMin: reminders.waterEveryMin,
      waterFrom: reminders.waterFrom,
      waterTo: reminders.waterTo,
      measureDueAt,
      meals: meals.map((meal) => ({ id: meal.id, name: meal.name, kcal: meal.kcal, protein: meal.protein })),
      waterTargetMl: target?.waterMl ?? 0,
      muted: {
        date: todayKey,
        meals: (Object.keys(todayLog.eaten) as MealId[]).filter((id) => todayLog.eaten[id]),
        water: !!target && todayLog.waterMl >= target.waterMl,
      },
    }),
    [reminders, meals, target, todayKey, todayLog.eaten, todayLog.waterMl, measureDueAt],
  )

  const latest = useRef({ reminders, meals, waterMl: todayLog.waterMl, waterTargetMl: target?.waterMl ?? 0, measurementDue })
  latest.current = { reminders, meals, waterMl: todayLog.waterMl, waterTargetMl: target?.waterMl ?? 0, measurementDue }

  useEffect(() => {
    if (!hydrated) return
    const tick = () => {
      const current = new Date()
      setNow((prev) => (dateKey(prev) === dateKey(current) ? prev : current))
      fireDue(dueReminders({ now: current, ...latest.current }))
    }
    tick()
    const id = window.setInterval(tick, 30_000)
    return () => window.clearInterval(id)
  }, [hydrated])

  useEffect(() => {
    if (!hydrated || push !== 'on') return
    const id = window.setTimeout(() => void syncPush(schedule), 1200)
    return () => window.clearTimeout(id)
  }, [hydrated, push, schedule])

  const update: UpdateProfile = useCallback((key, value) => {
    setProfile((prev) => ({ ...prev, [key]: value }))
    if (MEASUREMENT_KEYS.includes(key)) setMeasuredAt(new Date().toISOString())
  }, [])

  const addWorkout = useCallback((workout: WorkoutSession) => {
    setWorkouts((previous) => [workout, ...previous].slice(0, 500))
  }, [])
  const removeWorkout = useCallback((id: string) => {
    setWorkouts((previous) => previous.filter((workout) => workout.id !== id))
  }, [])

  const updateToday = useCallback(
    (fn: (d: DayLog) => DayLog) => setDays((prev) => ({ ...prev, [todayKey]: fn(prev[todayKey] ?? EMPTY_DAY) })),
    [todayKey],
  )
  const toggleMeal = useCallback(
    (id: MealId) => updateToday((d) => ({ ...d, eaten: { ...d.eaten, [id]: !d.eaten[id] } })),
    [updateToday],
  )
  const setWater = useCallback((ml: number) => updateToday((d) => ({ ...d, waterMl: Math.max(0, ml) })), [updateToday])
  const addCustom = useCallback(
    (meal: CustomMeal) => {
      updateToday((d) => ({
        ...d,
        eaten: { ...d.eaten, [meal.slot]: true },
        custom: [...d.custom.filter((existing) => existing.slot !== meal.slot), meal],
      }))
      setSheetSlot(null)
    },
    [updateToday],
  )
  const removeCustom = useCallback(
    (id: string) => updateToday((d) => {
      const removed = d.custom.find((meal) => meal.id === id)
      const custom = d.custom.filter((meal) => meal.id !== id)
      const eaten = removed && !custom.some((meal) => meal.slot === removed.slot)
        ? { ...d.eaten, [removed.slot]: false }
        : d.eaten
      return { ...d, eaten, custom }
    }),
    [updateToday],
  )
  const openSheet = useCallback((slot?: MealId) => setSheetSlot(slot ?? guessSlot(reminders.mealTimes)), [reminders.mealTimes])
  const closeSheet = useCallback(() => setSheetSlot(null), [])

  const enableBackground = useCallback(async () => {
    const next = await enablePush({ ...schedule, enabled: true })
    setPush(next)
    return next
  }, [schedule])

  const disableBackground = useCallback(async () => {
    await disablePush()
    setPush('off')
  }, [])

  function changeTab(next: Tab) {
    setTab(next)
    window.scrollTo({ top: 0 })
  }

  if (!hydrated) return <div className="min-h-dvh bg-background" aria-busy="true" />

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background md:border-x md:border-border">
      {!online && (
        <p
          role="status"
          className="sticky top-0 z-20 flex items-center justify-center gap-2 border-b border-border bg-secondary px-4 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)] text-center text-xs font-medium text-foreground"
        >
          <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
          Offline — your profile, workouts and meals are saved on this device.
        </p>
      )}
      <main className="flex-1 px-4 pb-32 pt-[max(env(safe-area-inset-top),1.5rem)]">
        {storageFull && (
          <p role="alert" className="mb-4 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
            Device storage is full. Remove a few meal photos or old workout sessions so new entries can be saved.
          </p>
        )}
        {!plan || tab === 'profile' ? (
          <ProfileScreen
            profile={profile}
            update={update}
            invalid={!plan}
            onDone={plan ? () => changeTab('fuel') : undefined}
            plan={plan}
            days={days}
            todayKey={todayKey}
            reminders={reminders}
            onRemindersChange={setReminders}
            daysSinceMeasured={daysSinceMeasured}
            pushStatus={push}
            onEnablePush={enableBackground}
            onDisablePush={disableBackground}
          />
        ) : tab === 'exercise' ? (
          <ExerciseScreen
            profile={profile}
            update={update}
            workouts={workouts}
            summary={workoutSummary}
            plan={plan}
            measuredAt={measuredAt}
            onNavigate={changeTab}
            onAddWorkout={addWorkout}
            onRemoveWorkout={removeWorkout}
          />
        ) : (
          <TodayScreen
            plan={plan}
            profile={profile}
            meals={meals}
            eaten={todayLog.eaten}
            custom={todayLog.custom}
            totals={totals}
            onToggleMeal={toggleMeal}
            onAddMeal={openSheet}
            onRemoveCustom={removeCustom}
            waterMl={todayLog.waterMl}
            onWaterChange={setWater}
            onNavigate={changeTab}
            measurementDue={measurementDue}
          />
        )}
      </main>
      <BottomNav tab={plan ? tab : 'profile'} onChange={changeTab} />
      {sheetSlot && <AddMealSheet slot={sheetSlot} onClose={closeSheet} onSave={addCustom} />}
    </div>
  )
}
