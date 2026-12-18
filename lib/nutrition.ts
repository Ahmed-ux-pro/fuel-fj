export type Sex = 'male' | 'female'
export type UnitSystem = 'metric' | 'imperial'
export type Goal = 'lose' | 'maintain' | 'gain'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete'
export type Climate = 'cold' | 'mild' | 'warm' | 'hot' | 'extreme'

export const ACTIVITY_LEVELS: Record<
  ActivityLevel,
  { label: string; description: string; multiplier: number; proteinPerKg: number }
> = {
  sedentary: { label: 'Sedentary', description: 'Mostly seated outside logged workouts', multiplier: 1.2, proteinPerKg: 1.2 },
  light: { label: 'Light', description: 'Light daily movement outside logged workouts', multiplier: 1.375, proteinPerKg: 1.4 },
  moderate: { label: 'Moderate', description: 'Moderate daily movement outside logged workouts', multiplier: 1.55, proteinPerKg: 1.6 },
  active: { label: 'Very active', description: 'Active day outside logged workouts', multiplier: 1.725, proteinPerKg: 1.8 },
  athlete: { label: 'Athlete', description: 'Physically demanding day outside logged workouts', multiplier: 1.9, proteinPerKg: 2.0 },
}

export const GOALS: Record<Goal, { label: string; calorieDelta: number }> = {
  lose: { label: 'Lose', calorieDelta: -500 },
  maintain: { label: 'Maintain', calorieDelta: 0 },
  gain: { label: 'Gain', calorieDelta: 300 },
}

export const CLIMATES: Record<Climate, { label: string; range: string; extraMl: number }> = {
  cold: { label: 'Cold', range: 'Under 10°C', extraMl: 0 },
  mild: { label: 'Mild', range: '10–20°C', extraMl: 0 },
  warm: { label: 'Warm', range: '20–27°C', extraMl: 400 },
  hot: { label: 'Hot', range: '27–34°C', extraMl: 800 },
  extreme: { label: 'Very hot', range: '34°C+', extraMl: 1300 },
}

export function climateFromTemperature(celsius: number): Climate {
  if (celsius < 10) return 'cold'
  if (celsius < 20) return 'mild'
  if (celsius < 27) return 'warm'
  if (celsius < 34) return 'hot'
  return 'extreme'
}

export interface ProfileInput {
  sex: Sex
  age: number
  weightKg: number
  heightCm: number
  activity: ActivityLevel
  goal: Goal
  exerciseMinutes: number
  exerciseIntensityFactor?: number
  workoutFuelKcal?: number
  supplementFuelKcal?: number
  climate: Climate
  humid: boolean
}

export interface Plan {
  bmr: number
  maintenance: number
  baselineTarget: number
  workoutCreditKcal: number
  target: number
  protein: { grams: number; kcal: number; pct: number }
  carbs: { grams: number; kcal: number; pct: number }
  fat: { grams: number; kcal: number; pct: number }
  fiberGrams: number
  bmi: number
  water: {
    totalMl: number
    baseMl: number
    exerciseMl: number
    weatherMl: number
    glasses: number
  }
}

const FAT_SHARE = 0.28
const MIN_CALORIES: Record<Sex, number> = { male: 1500, female: 1200 }

export function calculatePlan(input: ProfileInput): Plan {
  const { sex, age, weightKg, heightCm, activity, goal, exerciseMinutes, climate, humid } = input
  const workoutFuelKcal = Math.min(800, Math.max(0, Math.round(input.workoutFuelKcal ?? 0)))
  const supplementFuelKcal = Math.min(1000, Math.max(0, Math.round(input.supplementFuelKcal ?? 0)))

  // Mifflin-St Jeor equation
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)
  const maintenance = bmr * ACTIVITY_LEVELS[activity].multiplier
  const baselineTarget = Math.max(MIN_CALORIES[sex], maintenance + GOALS[goal].calorieDelta + supplementFuelKcal)
  const target = Math.max(MIN_CALORIES[sex], baselineTarget + workoutFuelKcal)
  const workoutCreditKcal = target - baselineTarget

  const proteinPerKg = ACTIVITY_LEVELS[activity].proteinPerKg + (goal === 'lose' ? 0.2 : 0)
  const proteinGrams = weightKg * proteinPerKg
  const proteinKcal = proteinGrams * 4
  const fatKcal = target * FAT_SHARE
  const fatGrams = fatKcal / 9
  const carbsKcal = Math.max(0, target - proteinKcal - fatKcal)
  const carbsGrams = carbsKcal / 4

  const baseMl = Math.min(3500, Math.max(1200, weightKg * 35))
  const intensityFactor = Math.min(1.2, Math.max(0.8, input.exerciseIntensityFactor ?? 1))
  const exerciseMl = Math.min(2500, (exerciseMinutes / 60) * 450 * intensityFactor)
  const hotEnoughForHumidity = climate === 'warm' || climate === 'hot' || climate === 'extreme'
  const weatherMl = CLIMATES[climate].extraMl + (humid && hotEnoughForHumidity ? 250 : 0)
  const totalMl = Math.min(5000, baseMl + exerciseMl + weatherMl)

  const heightM = heightCm / 100

  return {
    bmr: Math.round(bmr),
    maintenance: Math.round(maintenance),
    baselineTarget: Math.round(baselineTarget),
    workoutCreditKcal: Math.round(workoutCreditKcal),
    target: Math.round(target),
    protein: { grams: Math.round(proteinGrams), kcal: Math.round(proteinKcal), pct: Math.round((proteinKcal / target) * 100) },
    carbs: { grams: Math.round(carbsGrams), kcal: Math.round(carbsKcal), pct: Math.round((carbsKcal / target) * 100) },
    fat: { grams: Math.round(fatGrams), kcal: Math.round(fatKcal), pct: Math.round((fatKcal / target) * 100) },
    fiberGrams: Math.round((target / 1000) * 14),
    bmi: Math.round((weightKg / (heightM * heightM)) * 10) / 10,
    water: {
      totalMl: Math.round(totalMl / 50) * 50,
      baseMl: Math.round(baseMl),
      exerciseMl: Math.round(exerciseMl),
      weatherMl,
      glasses: Math.ceil(totalMl / GLASS_ML),
    },
  }
}

export type MealId = 'breakfast' | 'lunch' | 'snack' | 'dinner'

export const MEAL_TEMPLATES: {
  id: MealId
  name: string
  time: string
  share: number
  image: string
  imageSmall: string
  ideas: string[]
}[] = [
  {
    id: 'breakfast',
    name: 'Breakfast',
    time: '7:30 AM',
    share: 0.25,
    image: '/meals/breakfast-960.webp',
    imageSmall: '/meals/breakfast-480.webp',
    ideas: ['Greek yogurt, oats & berries', 'Eggs on whole-grain toast', 'Banana protein smoothie'],
  },
  {
    id: 'lunch',
    name: 'Lunch',
    time: '12:30 PM',
    share: 0.35,
    image: '/meals/lunch-960.webp',
    imageSmall: '/meals/lunch-480.webp',
    ideas: ['Grilled chicken, rice & veggies', 'Tuna wrap with salad', 'Lentil & quinoa bowl'],
  },
  {
    id: 'snack',
    name: 'Snack',
    time: '4:00 PM',
    share: 0.1,
    image: '/meals/snack-960.webp',
    imageSmall: '/meals/snack-480.webp',
    ideas: ['Apple with peanut butter', 'Handful of almonds', 'Cottage cheese & fruit'],
  },
  {
    id: 'dinner',
    name: 'Dinner',
    time: '7:30 PM',
    share: 0.3,
    image: '/meals/dinner-960.webp',
    imageSmall: '/meals/dinner-480.webp',
    ideas: ['Salmon, sweet potato & broccoli', 'Lean beef stir-fry', 'Tofu curry with brown rice'],
  },
]

export interface MealTarget {
  id: MealId
  name: string
  time: string
  image: string
  imageSmall: string
  ideas: string[]
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export function splitMeals(plan: Plan): MealTarget[] {
  return MEAL_TEMPLATES.map(({ share, ...meal }) => ({
    ...meal,
    kcal: Math.round(plan.target * share),
    protein: Math.round(plan.protein.grams * share),
    carbs: Math.round(plan.carbs.grams * share),
    fat: Math.round(plan.fat.grams * share),
  }))
}

export const GLASS_ML = 200

export const LB_PER_KG = 2.20462
export const CM_PER_IN = 2.54
