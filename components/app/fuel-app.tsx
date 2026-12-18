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
  type WorkoutDraft,
  type WorkoutRoutine,
  type WaterIntakeEntry,
} from '@/lib/storage'
import { dueReminders, fireDue, nextReminder as getNextReminder, registerWorker } from '@/lib/reminders'
import { disablePush, enablePush, pushStatus, syncPush, type PushStatus } from '@/lib/push'
import type { PushSchedule } from '@/lib/push-types'
import { normalizeCustomExercises, type ExerciseDefinition } from '@/lib/exercise-library'
import { BottomNav, type Tab } from './bottom-nav'
import { TodayScreen } from './today-screen'
import { ProfileScreen } from './profile-screen'
import { AddMealSheet } from './add-meal-sheet'
import { ExerciseScreen } from './exercise-screen'
import { normalizeRoutines, normalizeWorkoutDraft, normalizeWorkouts, summarizeWorkouts } from '@/lib/training'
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
  workoutCreditPercent: number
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
  workoutCreditPercent: 50,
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
    exerciseMinutes: workoutSummary.todayMinutes,
    exerciseIntensityFactor: workoutSummary.todayEffort
      ? Math.min(1.2, Math.max(0.8, 0.8 + (workoutSummary.todayEffort - 1) / 9 * 0.4))
      : 1,
    workoutFuelKcal: Math.round(workoutSummary.todayFuelKcal * p.workoutCreditPercent / 100),
    supplementFuelKcal: typeof p.supplementFuelKcal === 'number' ? Math.max(0, p.supplementFuelKcal) : 0,
    climate: p.climate,
    humid: p.humid,
  })
}

function sameTarget(a: DayTarget | undefined, b: DayTarget) {
  return !!a && a.kcal === b.kcal && a.protein === b.protein && a.carbs === b.carbs && a.fat === b.fat && a.waterMl === b.waterMl
}

function storedWaterEntries(day: DayLog, dayKey: string): WaterIntakeEntry[] {
  if (Array.isArray(day.waterEntries)) return day.waterEntries
  return day.waterMl > 0 ? [{ id: `legacy-${dayKey}`, amountMl: day.waterMl, loggedAt: `${dayKey}T12:00:00` }] : []
}

export function FuelApp() {
  const [hydrated, setHydrated] = useState(false)
  const [tab, setTab] = useState<Tab>('fuel')
  const [profile, setProfile] = useState<ProfileState>(DEFAULT_PROFILE)
  const [days, setDays] = useState<DayLogs>({})
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([])
  const [workoutRoutines, setWorkoutRoutines] = useState<WorkoutRoutine[]>([])
  const [customExercises, setCustomExercises] = useState<ExerciseDefinition[]>([])
  const [workoutDraft, setWorkoutDraft] = useState<WorkoutDraft | null>(null)
  const [reminders, setReminders] = useState<ReminderSettings>(DEFAULT_REMINDERS)
  const [measuredAt, setMeasuredAt] = useState<string>('')
  const [now, setNow] = useState(() => new Date())
  const [sheetSlot, setSheetSlot] = useState<MealId | null>(null)
  const [sheetEditingMeal, setSheetEditingMeal] = useState<CustomMeal | null>(null)
  const [storageFull, setStorageFull] = useState(false)
  const [push, setPush] = useState<PushStatus>('off')
  const [pushSyncError, setPushSyncError] = useState('')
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
      workoutCreditPercent: typeof storedProfile.workoutCreditPercent === 'number'
        ? Math.max(0, Math.min(75, Math.round(storedProfile.workoutCreditPercent)))
        : DEFAULT_PROFILE.workoutCreditPercent,
    })
    setWorkouts(normalizeWorkouts(storedWorkouts))
    setWorkoutRoutines(normalizeRoutines(readJSON<unknown>(KEYS.workoutRoutines, [])))
    setCustomExercises(normalizeCustomExercises(readJSON<unknown>(KEYS.customExercises, [])))
    setWorkoutDraft(normalizeWorkoutDraft(readJSON<unknown>(KEYS.workoutDraft, null)))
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
    const routinesSaved = writeJSON(KEYS.workoutRoutines, workoutRoutines.slice(0, 30))
    const exercisesSaved = writeJSON(KEYS.customExercises, customExercises.slice(0, 100))
    const draftSaved = writeJSON(KEYS.workoutDraft, workoutDraft)
    setStorageFull(!daysSaved || !workoutsSaved || !routinesSaved || !exercisesSaved || !draftSaved)
  }, [hydrated, days, workouts, workoutRoutines, customExercises, workoutDraft])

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
  const waterEntries = storedWaterEntries(todayLog, todayKey)
  const waterHistory = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index))
    const key = dateKey(date)
    const log = days[key]
    return { date: key, consumedMl: log?.waterMl ?? 0, targetMl: log?.target?.waterMl ?? target?.waterMl ?? 0 }
  })
  const totals = dayTotals({ ...todayLog, target })
  const measuredTime = measuredAt ? new Date(measuredAt).getTime() : Number.NaN
  const daysSinceMeasured = Number.isFinite(measuredTime)
    ? Math.max(0, Math.floor((now.getTime() - measuredTime) / DAY_MS))
    : 0
  const measurementDue = daysSinceMeasured >= MEASURE_EVERY_DAYS
  const measureDueAt = Number.isFinite(measuredTime)
    ? dateKey(new Date(measuredTime + MEASURE_EVERY_DAYS * DAY_MS))
    : todayKey
  const nextReminder = useMemo(
    () => getNextReminder({
      now,
      reminders,
      meals,
      waterMl: todayLog.waterMl,
      waterTargetMl: target?.waterMl ?? 0,
      measurementDue,
    }),
    [now, reminders, meals, todayLog.waterMl, target?.waterMl, measurementDue],
  )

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
      setNow((prev) => (
        dateKey(prev) === dateKey(current) && prev.getHours() === current.getHours() && prev.getMinutes() === current.getMinutes()
          ? prev
          : current
      ))
      fireDue(dueReminders({ now: current, ...latest.current }))
    }
    tick()
    const id = window.setInterval(tick, 30_000)
    return () => window.clearInterval(id)
  }, [hydrated])

  useEffect(() => {
    if (!hydrated || push !== 'on') return
    const id = window.setTimeout(() => {
      void syncPush(schedule).then((synced) => {
        setPushSyncError(synced ? '' : 'Reminder settings could not sync. Retry when you are online.')
      })
    }, 1200)
    return () => window.clearTimeout(id)
  }, [hydrated, push, schedule])

  const update: UpdateProfile = useCallback((key, value) => {
    setProfile((prev) => ({ ...prev, [key]: value }))
    if (MEASUREMENT_KEYS.includes(key)) setMeasuredAt(new Date().toISOString())
  }, [])

  const refreshWorkoutTargets = useCallback((sessions: WorkoutSession[], dates: string[]) => {
    const weightKg = typeof profile.weightKg === 'number' ? profile.weightKg : 75
    setDays((previous) => {
      let next = previous
      for (const key of new Set(dates)) {
        const date = new Date(`${key}T12:00:00`)
        const dailyPlan = toPlan(profile, summarizeWorkouts(sessions, weightKg, date))
        if (!dailyPlan) continue
        const existing = next[key] ?? EMPTY_DAY
        const target = { kcal: dailyPlan.target, protein: dailyPlan.protein.grams, carbs: dailyPlan.carbs.grams, fat: dailyPlan.fat.grams, waterMl: dailyPlan.water.totalMl }
        if (sameTarget(existing.target, target)) continue
        if (next === previous) next = { ...previous }
        next[key] = { ...existing, target }
      }
      return next
    })
  }, [profile])
  const saveWorkout = useCallback((workout: WorkoutSession) => {
    const previousWorkout = workouts.find((item) => item.id === workout.id)
    const nextWorkouts = [workout, ...workouts.filter((item) => item.id !== workout.id)].slice(0, 500)
    setWorkouts(nextWorkouts)
    refreshWorkoutTargets(nextWorkouts, [previousWorkout?.loggedAt, workout.loggedAt].filter((value): value is string => !!value).map((value) => dateKey(new Date(value))))
    setWorkoutDraft(null)
  }, [workouts, refreshWorkoutTargets])
  const removeWorkout = useCallback((id: string) => {
    const removed = workouts.find((workout) => workout.id === id)
    const nextWorkouts = workouts.filter((workout) => workout.id !== id)
    setWorkouts(nextWorkouts)
    if (removed) refreshWorkoutTargets(nextWorkouts, [dateKey(new Date(removed.loggedAt))])
  }, [workouts, refreshWorkoutTargets])
  const saveRoutine = useCallback((routine: WorkoutRoutine) => {
    setWorkoutRoutines((previous) => [routine, ...previous.filter((item) => item.id !== routine.id)].slice(0, 30))
  }, [])
  const removeRoutine = useCallback((id: string) => {
    setWorkoutRoutines((previous) => previous.filter((routine) => routine.id !== id))
  }, [])
  const saveCustomExercise = useCallback((exercise: ExerciseDefinition) => {
    setCustomExercises((previous) => [exercise, ...previous.filter((item) => item.id !== exercise.id)].slice(0, 100))
  }, [])

  const updateToday = useCallback(
    (fn: (d: DayLog) => DayLog) => setDays((prev) => ({ ...prev, [todayKey]: fn(prev[todayKey] ?? EMPTY_DAY) })),
    [todayKey],
  )
  const toggleMeal = useCallback(
    (id: MealId) => updateToday((d) => ({ ...d, eaten: { ...d.eaten, [id]: !d.eaten[id] } })),
    [updateToday],
  )
  const commitWaterEntries = useCallback((entries: WaterIntakeEntry[]) => {
    const waterEntries = entries.slice(-200).filter((entry) => Number.isInteger(entry.amountMl) && entry.amountMl > 0 && entry.amountMl <= 5000)
    const waterMl = waterEntries.reduce((sum, entry) => sum + entry.amountMl, 0)
    updateToday((day) => ({ ...day, waterEntries, waterMl }))
  }, [updateToday])
  const addWater = useCallback((amountMl: number) => {
    if (!Number.isInteger(amountMl) || amountMl < 1 || amountMl > 5000) return
    const entries = storedWaterEntries(days[todayKey] ?? EMPTY_DAY, todayKey)
    commitWaterEntries([...entries, { id: crypto.randomUUID(), amountMl, loggedAt: new Date().toISOString() }])
  }, [commitWaterEntries, days, todayKey])
  const updateWater = useCallback((id: string, amountMl: number) => {
    if (!Number.isInteger(amountMl) || amountMl < 1 || amountMl > 5000) return
    const entries = storedWaterEntries(days[todayKey] ?? EMPTY_DAY, todayKey)
    commitWaterEntries(entries.map((entry) => entry.id === id ? { ...entry, amountMl } : entry))
  }, [commitWaterEntries, days, todayKey])
  const removeWater = useCallback((id: string) => {
    const entries = storedWaterEntries(days[todayKey] ?? EMPTY_DAY, todayKey)
    commitWaterEntries(entries.filter((entry) => entry.id !== id))
  }, [commitWaterEntries, days, todayKey])
  const addCustom = useCallback(
    (meal: CustomMeal) => {
      updateToday((d) => {
        const previousMeal = d.custom.find((existing) => existing.id === meal.id)
        const custom = [...d.custom.filter((existing) => existing.id !== meal.id), meal]
        const eaten = { ...d.eaten, [meal.slot]: true }
        if (previousMeal && previousMeal.slot !== meal.slot && !custom.some((entry) => entry.slot === previousMeal.slot)) {
          eaten[previousMeal.slot] = false
        }
        return { ...d, eaten, custom }
      })
      setSheetSlot(null)
      setSheetEditingMeal(null)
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
  const openSheet = useCallback((slot?: MealId) => {
    setSheetEditingMeal(null)
    setSheetSlot(slot ?? guessSlot(reminders.mealTimes))
  }, [reminders.mealTimes])
  const openEditMeal = useCallback((meal: CustomMeal) => {
    setSheetEditingMeal(meal)
    setSheetSlot(meal.slot)
  }, [])
  const closeSheet = useCallback(() => {
    setSheetSlot(null)
    setSheetEditingMeal(null)
  }, [])

  const enableBackground = useCallback(async () => {
    const next = await enablePush({ ...schedule, enabled: true })
    setPush(next)
    return next
  }, [schedule])

  const disableBackground = useCallback(async () => {
    const disabled = await disablePush()
    if (disabled) setPush('off')
    return disabled
  }, [])

  const retryPushSync = useCallback(async () => {
    const synced = await syncPush(schedule)
    setPushSyncError(synced ? '' : 'Reminder settings could not sync. Retry when you are online.')
    return synced
  }, [schedule])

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
            pushSyncError={pushSyncError}
            onRetryPushSync={retryPushSync}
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
            routines={workoutRoutines}
            customExercises={customExercises}
            draft={workoutDraft}
            onDraftChange={setWorkoutDraft}
            onSaveWorkout={saveWorkout}
            onRemoveWorkout={removeWorkout}
            onSaveRoutine={saveRoutine}
            onRemoveRoutine={removeRoutine}
            onSaveCustomExercise={saveCustomExercise}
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
            onEditMeal={openEditMeal}
            onRemoveCustom={removeCustom}
            waterMl={todayLog.waterMl}
            waterEntries={waterEntries}
            waterHistory={waterHistory}
            onAddWater={addWater}
            onUpdateWater={updateWater}
            onRemoveWater={removeWater}
            workoutSummary={workoutSummary}
            onNavigate={changeTab}
            measurementDue={measurementDue}
            nextReminder={nextReminder}
          />
        )}
      </main>
      <BottomNav tab={plan ? tab : 'profile'} onChange={changeTab} />
      {sheetSlot && <AddMealSheet key={sheetEditingMeal?.id ?? sheetSlot} slot={sheetSlot} existing={sheetEditingMeal ?? undefined} onClose={closeSheet} onSave={addCustom} />}
    </div>
  )
}
