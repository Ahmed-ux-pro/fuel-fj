import type { WorkoutExercise } from './storage'

export interface ExerciseDefinition {
  id: string
  name: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  category: string
  bodyweight?: boolean
  instructions?: string
}

export const EXERCISE_LIBRARY: ExerciseDefinition[] = [
  { id: 'bench-press', name: 'Bench press', primaryMuscle: 'Chest', secondaryMuscles: ['Triceps', 'Shoulders'], equipment: 'Barbell', category: 'Compound' },
  { id: 'incline-dumbbell-press', name: 'Incline dumbbell press', primaryMuscle: 'Chest', secondaryMuscles: ['Triceps', 'Shoulders'], equipment: 'Dumbbells', category: 'Compound' },
  { id: 'squat', name: 'Back squat', primaryMuscle: 'Quadriceps', secondaryMuscles: ['Glutes', 'Hamstrings'], equipment: 'Barbell', category: 'Compound' },
  { id: 'deadlift', name: 'Deadlift', primaryMuscle: 'Hamstrings', secondaryMuscles: ['Glutes', 'Back'], equipment: 'Barbell', category: 'Compound' },
  { id: 'shoulder-press', name: 'Overhead shoulder press', primaryMuscle: 'Shoulders', secondaryMuscles: ['Triceps', 'Core'], equipment: 'Barbell', category: 'Compound' },
  { id: 'pull-up', name: 'Pull-up', primaryMuscle: 'Back', secondaryMuscles: ['Biceps', 'Core'], equipment: 'Pull-up bar', category: 'Compound', bodyweight: true },
  { id: 'barbell-row', name: 'Barbell row', primaryMuscle: 'Back', secondaryMuscles: ['Biceps', 'Rear delts'], equipment: 'Barbell', category: 'Compound' },
  { id: 'lat-pulldown', name: 'Lat pulldown', primaryMuscle: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Cable', category: 'Compound' },
  { id: 'dumbbell-curl', name: 'Dumbbell curl', primaryMuscle: 'Biceps', secondaryMuscles: ['Forearms'], equipment: 'Dumbbells', category: 'Isolation' },
  { id: 'triceps-extension', name: 'Triceps extension', primaryMuscle: 'Triceps', secondaryMuscles: ['Shoulders'], equipment: 'Cable', category: 'Isolation' },
  { id: 'leg-press', name: 'Leg press', primaryMuscle: 'Quadriceps', secondaryMuscles: ['Glutes', 'Hamstrings'], equipment: 'Machine', category: 'Compound' },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', primaryMuscle: 'Hamstrings', secondaryMuscles: ['Glutes', 'Back'], equipment: 'Barbell', category: 'Compound' },
  { id: 'plank', name: 'Plank', primaryMuscle: 'Core', secondaryMuscles: ['Shoulders'], equipment: 'Bodyweight', category: 'Core', bodyweight: true },
  { id: 'push-up', name: 'Push-up', primaryMuscle: 'Chest', secondaryMuscles: ['Triceps', 'Core'], equipment: 'Bodyweight', category: 'Compound', bodyweight: true },
  { id: 'lunge', name: 'Walking lunge', primaryMuscle: 'Quadriceps', secondaryMuscles: ['Glutes', 'Hamstrings'], equipment: 'Bodyweight or dumbbells', category: 'Compound', bodyweight: true },
  { id: 'calf-raise', name: 'Calf raise', primaryMuscle: 'Calves', secondaryMuscles: [], equipment: 'Machine or bodyweight', category: 'Isolation', bodyweight: true },
]

export function normalizeCustomExercises(value: unknown): ExerciseDefinition[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, 100).flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const exercise = item as Partial<ExerciseDefinition>
    if (typeof exercise.id !== 'string' || !exercise.id.startsWith('custom-') || typeof exercise.name !== 'string' || exercise.name.trim().length < 2) return []
    return [{
      id: exercise.id.slice(0, 100),
      name: exercise.name.trim().slice(0, 80),
      primaryMuscle: typeof exercise.primaryMuscle === 'string' ? exercise.primaryMuscle.slice(0, 40) : 'Other',
      secondaryMuscles: Array.isArray(exercise.secondaryMuscles) ? exercise.secondaryMuscles.filter((muscle): muscle is string => typeof muscle === 'string').slice(0, 8) : [],
      equipment: typeof exercise.equipment === 'string' ? exercise.equipment.slice(0, 60) : 'Custom',
      category: typeof exercise.category === 'string' ? exercise.category.slice(0, 40) : 'Custom',
      bodyweight: exercise.bodyweight === true,
    }]
  })
}

export function toWorkoutExercise(definition: ExerciseDefinition, id = crypto.randomUUID()): WorkoutExercise {
  return {
    id,
    exerciseId: definition.id,
    name: definition.name,
    primaryMuscle: definition.primaryMuscle,
    secondaryMuscles: definition.secondaryMuscles,
    equipment: definition.equipment,
    category: definition.category,
    bodyweight: !!definition.bodyweight,
    sets: [{ id: crypto.randomUUID(), reps: 8, weightKg: definition.bodyweight ? null : 20, kind: 'working' }],
  }
}
