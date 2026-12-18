import assert from 'node:assert/strict'
import test from 'node:test'
import { calculatePlan } from '../lib/nutrition.ts'

const input = {
  sex: 'male', age: 30, weightKg: 75, heightCm: 178, activity: 'moderate', goal: 'maintain',
  exerciseMinutes: 0, climate: 'mild', humid: false,
}

test('workout credits apply on top of the calorie floor and remain transparent', () => {
  const belowFloor = calculatePlan({
    ...input,
    age: 14,
    weightKg: 30,
    heightCm: 120,
    activity: 'sedentary',
    goal: 'lose',
    workoutFuelKcal: 200,
  })
  assert.equal(belowFloor.baselineTarget, 1500)
  assert.equal(belowFloor.workoutCreditKcal, 200)
  assert.equal(belowFloor.target, 1700)
})

test('supplement fuel is part of the baseline while zero workout credit leaves it unchanged', () => {
  const plan = calculatePlan({ ...input, supplementFuelKcal: 125, workoutFuelKcal: 0 })
  assert.equal(plan.baselineTarget, plan.target)
  assert.equal(plan.workoutCreditKcal, 0)
  assert.equal(plan.target, plan.maintenance + 125)
})

test('hydration target remains capped at a conservative daily estimate', () => {
  const plan = calculatePlan({
    ...input,
    weightKg: 300,
    exerciseMinutes: 600,
    exerciseIntensityFactor: 1.2,
    climate: 'extreme',
    humid: true,
  })
  assert.equal(plan.water.totalMl, 5000)
})
