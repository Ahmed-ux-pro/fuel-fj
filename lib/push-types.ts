import type { MealId } from './nutrition'

export interface PushMeal {
  id: MealId
  name: string
  kcal: number
  protein: number
}

export interface PushSchedule {
  enabled: boolean
  mealTimes: Record<MealId, string>
  water: boolean
  waterEveryMin: number
  waterFrom: string
  waterTo: string
  measureDueAt: string | null
  meals: PushMeal[]
  waterTargetMl: number
  muted: {
    date: string
    meals: MealId[]
    water: boolean
  }
}

export interface PushSubscriptionPayload {
  endpoint: string
  keys: { p256dh: string; auth: string }
}
