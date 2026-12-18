import assert from 'node:assert/strict'
import test from 'node:test'
import { dueForSchedule, nextDueAt, sanitizeSchedule, sanitizeTimeZone } from '../lib/push-schedule.ts'

const schedule = (overrides = {}) => sanitizeSchedule({
  enabled: true,
  mealTimes: { breakfast: '08:00' },
  meals: [{ id: 'breakfast', name: 'Breakfast', kcal: 400, protein: 20 }],
  water: false,
  ...overrides,
})

test('reminders follow the subscription timezone across a UTC date boundary', () => {
  const due = dueForSchedule(schedule(), 'Asia/Tokyo', new Date('2026-01-01T23:05:00.000Z'))
  assert.deepEqual(due.map((item) => item.key), ['2026-01-02:meal:breakfast'])
})

test('next reminder time follows the local clock through a daylight-saving transition', () => {
  const next = nextDueAt(schedule(), 'America/New_York', new Date('2026-03-08T11:00:00.000Z'))
  assert.equal(new Date(next).toISOString(), '2026-03-08T12:00:00.000Z')
})

test('invalid time zones and malformed schedule dates are normalized safely', () => {
  assert.equal(sanitizeTimeZone('Not/A_Timezone'), 'UTC')
  assert.equal(sanitizeTimeZone('Asia/Tokyo'), 'Asia/Tokyo')

  const cleaned = schedule({
    mealTimes: { breakfast: '25:00' },
    measureDueAt: '2026-02-30',
  })
  assert.equal(cleaned.mealTimes.breakfast, '08:00')
  assert.equal(cleaned.measureDueAt, null)
})
