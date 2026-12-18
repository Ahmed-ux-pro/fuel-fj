import assert from 'node:assert/strict'
import test from 'node:test'
import {
  estimateActiveCalories,
  estimateWorkoutHydration,
  exerciseVolume,
  normalizeWorkouts,
  sessionVolume,
  summarizeWorkouts,
  workingSets,
} from '../lib/training.ts'

const exercise = (id, sets) => ({
  id: `session-${id}`,
  exerciseId: 'bench-press',
  name: 'Bench press',
  primaryMuscle: 'Chest',
  secondaryMuscles: ['Triceps'],
  equipment: 'Barbell',
  category: 'Compound',
  bodyweight: false,
  sets,
})

const set = (id, reps, weightKg, kind = 'working') => ({ id, reps, weightKg, kind })
const workout = (id, loggedAt, exercises, overrides = {}) => ({
  id,
  title: 'Upper body',
  kind: 'strength',
  durationMin: 50,
  effort: 7,
  loggedAt,
  exercises,
  ...overrides,
})

test('strength volume counts loaded working sets, not warm-ups or bodyweight reps', () => {
  const bench = exercise('a', [set('1', 8, 60), set('2', 5, 40, 'warmup'), set('3', 6, null)])
  assert.equal(exerciseVolume(bench), 480)
})

test('legacy aggregate strength sessions migrate into structured exercises and sets', () => {
  const normalized = normalizeWorkouts([{
    id: 'legacy', title: 'Old workout', kind: 'strength', durationMin: 40,
    sets: 3, reps: 8, loadKg: 42.5, effort: 6, loggedAt: '2026-12-18T12:00:00.000Z',
  }])
  assert.equal(normalized.length, 1)
  assert.equal(normalized[0].exercises.length, 1)
  assert.equal(normalized[0].exercises[0].sets.length, 3)
  assert.equal(sessionVolume(normalized[0]), 1020)
  assert.equal(workingSets(normalized[0]), 3)
})

test('active calorie estimates use distinct activity MET bands and body weight', () => {
  const run = workout('run', '2026-12-18T12:00:00.000Z', [], { kind: 'cardio', cardio: { activity: 'running', distanceKm: 5 } })
  const yoga = workout('yoga', '2026-12-18T12:00:00.000Z', [], { kind: 'mobility', mobilityActivity: 'Yoga' })
  assert.ok(estimateActiveCalories(run, 75) > estimateActiveCalories(yoga, 75))
  assert.ok(estimateActiveCalories(run, 90) > estimateActiveCalories(run, 60))
})

test('workout hydration estimate is non-negative and capped for long sessions', () => {
  const longRun = workout('long', '2026-12-18T12:00:00.000Z', [], {
    kind: 'cardio', durationMin: 600, effort: 10, cardio: { activity: 'running' },
  })
  assert.ok(estimateWorkoutHydration(longRun) > 0)
  assert.ok(estimateWorkoutHydration(longRun) <= 1500)
})

test('summary reports comparable volume change and uses only the current week for weekly totals', () => {
  const now = new Date(2026, 11, 18, 14)
  const previous = workout('previous', new Date(2026, 11, 16, 14).toISOString(), [exercise('prev', [set('a', 8, 50), set('b', 8, 50)])])
  const current = workout('current', new Date(2026, 11, 18, 12).toISOString(), [exercise('current', [set('c', 8, 55), set('d', 8, 55)])])
  const olderWeek = workout('older-week', new Date(2026, 11, 10, 12).toISOString(), [exercise('old', [set('e', 8, 40)])])
  const summary = summarizeWorkouts([previous, current, olderWeek], 75, now)
  assert.equal(summary.todaySessions.length, 1)
  assert.equal(summary.weekSessionCount, 2)
  assert.equal(summary.weekWorkingSets, 4)
  assert.equal(summary.weekVolumeKg, 1680)
  assert.equal(summary.exerciseInsights[0].volumeChangePct, 10)
  assert.equal(summary.exerciseInsights[0].weightChangeKg, 5)
  assert.equal(summary.exerciseInsights[0].repsChange, 0)
  assert.equal(summary.personalRecords.length, 1)
})

test('cardio comparisons only use like activities and report distance and pace direction', () => {
  const now = new Date(2026, 11, 18, 14)
  const previous = workout('run-prev', new Date(2026, 11, 16, 14).toISOString(), [], {
    kind: 'cardio', durationMin: 40, cardio: { activity: 'running', distanceKm: 5 },
  })
  const current = workout('run-current', new Date(2026, 11, 18, 12).toISOString(), [], {
    kind: 'cardio', durationMin: 42, cardio: { activity: 'running', distanceKm: 6 },
  })
  const summary = summarizeWorkouts([previous, current], 75, now)
  assert.equal(summary.cardioComparisons.length, 1)
  assert.equal(summary.cardioComparisons[0].distanceChangePct, 20)
  assert.equal(summary.cardioComparisons[0].paceImproved, true)
  assert.equal(summary.cardioComparisons[0].paceUnit, 'min/km')
})

test('removing a session removes its calorie and hydration contribution on recalculation', () => {
  const now = new Date(2026, 11, 18, 14)
  const session = workout('one', now.toISOString(), [exercise('one', [set('1', 10, 50)])])
  const before = summarizeWorkouts([session], 75, now)
  const after = summarizeWorkouts([], 75, now)
  assert.ok(before.todayFuelKcal > 0)
  assert.ok(before.todayHydrationMl > 0)
  assert.equal(after.todayFuelKcal, 0)
  assert.equal(after.todayHydrationMl, 0)
})
