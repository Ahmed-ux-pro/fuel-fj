import assert from 'node:assert/strict'
import test from 'node:test'
import { dueReminders, nextReminder } from '../lib/reminders.ts'

const meals = [
  { id: 'breakfast', name: 'Breakfast', kcal: 400, protein: 20 },
  { id: 'lunch', name: 'Lunch', kcal: 600, protein: 30 },
]

const settings = {
  enabled: true,
  mealTimes: { breakfast: '08:00', lunch: '12:30', snack: '16:00', dinner: '19:30' },
  water: true,
  waterFrom: '08:00',
  waterTo: '20:00',
  waterEveryMin: 90,
}

test('next reminder selects the earliest remaining meal or water reminder', () => {
  const result = nextReminder({
    now: new Date('2026-01-01T08:10:00.000Z'),
    reminders: settings,
    meals,
    waterMl: 200,
    waterTargetMl: 2000,
    measurementDue: false,
  })
  assert.deepEqual(result, { title: 'Water', when: 'Today at 9:30 AM' })
})

test('monthly check-in is surfaced as the immediate next reminder', () => {
  const result = nextReminder({
    now: new Date('2026-01-01T08:10:00.000Z'),
    reminders: settings,
    meals,
    waterMl: 2000,
    waterTargetMl: 2000,
    measurementDue: true,
  })
  assert.deepEqual(result, { title: 'Monthly check-in', when: 'Due now' })
})

test('in-page reminders only fire inside the configured grace window', () => {
  const due = dueReminders({
    now: new Date('2026-01-01T08:05:00.000Z'),
    reminders: { ...settings, water: false },
    meals,
    waterMl: 0,
    waterTargetMl: 2000,
    measurementDue: false,
  })
  assert.deepEqual(due.map((item) => item.key), ['2026-01-01:meal:breakfast'])
})
