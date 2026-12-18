import type { WorkoutSession } from './storage'

export interface WorkoutSummary {
  todaySessions: WorkoutSession[]
  recentSessions: WorkoutSession[]
  todayMinutes: number
  todayDensity: number
  recentDensity: number
  densityFactor: number
  intensityFactor: number
  todayFuelKcal: number
  weekMinutes: number
  weekSessionCount: number
}

function isWorkoutSession(value: unknown): value is WorkoutSession {
  if (!value || typeof value !== 'object') return false
  const session = value as Partial<WorkoutSession>
  const validKind = session.kind === 'strength' || session.kind === 'cardio' || session.kind === 'mobility'
  const validStrength = session.kind !== 'strength' || (
    Number.isInteger(session.sets) && Number.isInteger(session.reps) &&
    (session.sets ?? 0) >= 1 && (session.sets ?? 0) <= 100 &&
    (session.reps ?? 0) >= 1 && (session.reps ?? 0) <= 500
  )
  return typeof session.id === 'string' && session.id.length > 0 && session.id.length <= 100 &&
    typeof session.title === 'string' && session.title.length > 0 && session.title.length <= 60 &&
    validKind && Number.isInteger(session.durationMin) && (session.durationMin ?? 0) >= 1 && (session.durationMin ?? 0) <= 600 &&
    validStrength && Number.isFinite(session.loadKg) && (session.loadKg ?? -1) >= 0 && (session.loadKg ?? 1001) <= 1000 &&
    Number.isInteger(session.effort) && (session.effort ?? 0) >= 1 && (session.effort ?? 0) <= 10 &&
    typeof session.loggedAt === 'string' && Number.isFinite(Date.parse(session.loggedAt))
}

export function normalizeWorkouts(value: unknown): WorkoutSession[] {
  return Array.isArray(value) ? value.filter(isWorkoutSession).slice(0, 500) : []
}

function localDayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function densityFor(sessions: WorkoutSession[]) {
  const strengthSessions = sessions.filter((session) => session.kind === 'strength')
  const minutes = strengthSessions.reduce((total, session) => total + session.durationMin, 0)
  const work = strengthSessions.reduce((total, session) => total + session.sets * session.reps * session.loadKg, 0)
  return minutes > 0 ? work / minutes : 0
}

function estimateActiveCalories(session: WorkoutSession, weightKg: number, densityFactor: number) {
  const effort = Math.min(10, Math.max(1, session.effort))
  const effortRatio = (effort - 1) / 9
  const baseMet = session.kind === 'cardio' ? 4 + effortRatio * 3 : session.kind === 'strength' ? 3.5 + effortRatio * 1.5 : 2 + effortRatio
  const densityMet = session.kind === 'strength' ? Math.min(0.6, Math.max(0, (densityFactor - 1) * 2)) : 0
  const met = baseMet + densityMet
  const activeCalories = ((met - 1) * 3.5 * weightKg * session.durationMin) / 200
  return Math.min(600, Math.max(0, Math.round(activeCalories)))
}

export function summarizeWorkouts(workouts: WorkoutSession[], weightKg: number, now = new Date()): WorkoutSummary {
  const todayKey = localDayKey(now)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const weekStart = startOfToday - 6 * 86_400_000
  const parsed = workouts
    .filter((session) => {
      const loggedAt = new Date(session.loggedAt).getTime()
      return Number.isFinite(loggedAt) && loggedAt >= weekStart && loggedAt < startOfToday + 86_400_000
    })
    .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime())
  const todaySessions = parsed.filter((session) => localDayKey(new Date(session.loggedAt)) === todayKey)
  const recentSessions = parsed.filter((session) => localDayKey(new Date(session.loggedAt)) !== todayKey)
  const todayMinutes = todaySessions.reduce((total, session) => total + session.durationMin, 0)
  const todayDensity = densityFor(todaySessions)
  const recentDensity = densityFor(recentSessions)
  const densityFactor = todayDensity > 0 && recentDensity > 0
    ? Math.min(1.2, Math.max(0.85, Math.sqrt(todayDensity / recentDensity)))
    : 1
  const effortAverage = todaySessions.length
    ? todaySessions.reduce((total, session) => total + session.effort, 0) / todaySessions.length
    : 6
  const effortFactor = 0.85 + (Math.min(10, Math.max(1, effortAverage)) - 1) / 9 * 0.3
  const intensityFactor = Math.min(1.35, Math.max(0.75, effortFactor * densityFactor))
  const todayFuelKcal = Math.min(
    800,
    todaySessions.reduce((total, session) => total + estimateActiveCalories(session, weightKg, densityFactor), 0),
  )

  return {
    todaySessions,
    recentSessions,
    todayMinutes,
    todayDensity: Math.round(todayDensity * 10) / 10,
    recentDensity: Math.round(recentDensity * 10) / 10,
    densityFactor,
    intensityFactor,
    todayFuelKcal,
    weekMinutes: parsed.reduce((total, session) => total + session.durationMin, 0),
    weekSessionCount: parsed.length,
  }
}
