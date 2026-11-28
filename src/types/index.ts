// All weights are stored internally in kilograms. Conversion to the user's
// display unit happens only at the UI boundary (see utils/units.ts).

export type WeightUnit = 'kg' | 'lb'
export type Theme = 'dark' | 'light'

/**
 * How the recorded weight should be interpreted.
 * - barbell:    total weight on the bar, INCLUDING the bar itself
 * - per-hand:   weight of one dumbbell / one cable handle
 * - stack:      machine or cable stack total
 * - bodyweight: added load on top of body weight (0 = bodyweight only)
 * - other:      total load (e.g. carries)
 */
export type LoadType = 'barbell' | 'per-hand' | 'stack' | 'bodyweight' | 'other'

/** reps = repetitions per set, duration = seconds per set */
export type TrackingType = 'reps' | 'duration'

export type ExerciseCategory = 'upper-compound' | 'lower-compound' | 'isolation'

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'

export interface Exercise {
  id: string
  /** Movement key shared by the same exercise across different days (e.g. "leg-press"). */
  key: string
  name: string
  sets: number
  /** Lower end of the rep range (or seconds for duration exercises). */
  repMin: number
  /** Upper end of the rep range (or seconds for duration exercises). */
  repMax: number
  startingWeight: number | null
  /** The weight the user is currently working with. Only changed by the user. */
  workingWeight: number | null
  loadType: LoadType
  trackingType: TrackingType
  category: ExerciseCategory
  muscleGroup: MuscleGroup
  /** Reps are recorded per side (lunges, single-arm rows...). */
  unilateral: boolean
  /** Optional override of the category weight increment (kg). */
  increment?: number | null
  notes?: string
}

export interface WorkoutDay {
  id: string
  name: string
  focus: string
  exercises: Exercise[]
}

export interface WorkoutProgram {
  days: WorkoutDay[]
  /** Index = JS weekday (0 = Sunday ... 6 = Saturday). null = rest day. */
  schedule: (string | null)[]
}

export interface WorkoutSet {
  id: string
  /** kg; null when not entered yet. 0 = bodyweight / empty bar not applicable. */
  weight: number | null
  /** Reps (per side for unilateral exercises). */
  reps: number | null
  /** Seconds, for duration exercises. */
  duration: number | null
  rir: number | null
  completed: boolean
  isWarmup: boolean
}

/** Snapshot of the exercise config + what was performed, stored with the session. */
export interface ExerciseLog {
  exerciseId: string
  exerciseKey: string
  name: string
  loadType: LoadType
  trackingType: TrackingType
  category: ExerciseCategory
  muscleGroup: MuscleGroup
  unilateral: boolean
  targetSets: number
  repMin: number
  repMax: number
  sets: WorkoutSet[]
  notes: string
  skipped: boolean
}

export interface WorkoutSession {
  id: string
  workoutDayId: string
  workoutName: string
  /** Local date of the workout, YYYY-MM-DD. */
  date: string
  startedAt: number
  endedAt: number
  durationSec: number
  exercises: ExerciseLog[]
  notes: string
}

export interface ActiveWorkout {
  id: string
  workoutDayId: string
  workoutName: string
  date: string
  startedAt: number
  exercises: ExerciseLog[]
  notes: string
  currentIndex: number
  rest: { endsAt: number; total: number } | null
}

export interface BodyWeightEntry {
  id: string
  date: string // YYYY-MM-DD
  weight: number // kg
  note?: string
}

export interface NutritionEntry {
  id: string
  date: string // YYYY-MM-DD
  label: string
  calories: number
  protein: number
  carbs: number
  fat: number
}

export type PersonalRecordType = 'max-weight' | 'best-reps' | 'e1rm' | 'max-duration'

export interface PersonalRecord {
  exerciseKey: string
  exerciseName: string
  type: PersonalRecordType
  value: number
  weight: number | null
  reps: number | null
  date: string
  sessionId: string
}

export interface WeightIncrements {
  upperCompound: number
  lowerCompound: number
  isolation: number
}

export interface NutritionTargets {
  calories: number
  carbs: number
  fat: number
  /** When null the protein target is derived from body weight × multiplier. */
  proteinOverride: number | null
}

export interface UserSettings {
  startingBodyWeight: number
  currentBodyWeight: number
  targetBodyWeight: number
  heightCm: number | null
  age: number | null
  unit: WeightUnit
  theme: Theme
  restTimerSec: number
  proteinMultiplier: number
  increments: WeightIncrements
  weeklyGainMin: number
  weeklyGainMax: number
  nutrition: NutritionTargets
}

export interface AppData {
  settings: UserSettings
  program: WorkoutProgram
  sessions: WorkoutSession[]
  bodyWeights: BodyWeightEntry[]
  nutrition: NutritionEntry[]
  activeWorkout: ActiveWorkout | null
}
