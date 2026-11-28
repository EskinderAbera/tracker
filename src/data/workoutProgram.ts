import type { Exercise, UserSettings, WorkoutDay, WorkoutProgram } from '../types'

type Seed = Omit<Exercise, 'id' | 'workingWeight' | 'key' | 'unilateral' | 'trackingType'> &
  Partial<Pick<Exercise, 'key' | 'unilateral' | 'trackingType'>>

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function day(id: string, name: string, focus: string, seeds: Seed[]): WorkoutDay {
  return {
    id,
    name,
    focus,
    exercises: seeds.map((s, i) => {
      const key = s.key ?? slugify(s.name)
      return {
        trackingType: 'reps',
        unilateral: false,
        ...s,
        key,
        id: `${id}-${i + 1}-${key}`,
        workingWeight: s.startingWeight,
      }
    }),
  }
}

export const DEFAULT_PROGRAM: WorkoutProgram = {
  days: [
    day('push-a', 'Push A', 'Strength emphasis', [
      { name: 'Barbell Bench Press', sets: 4, repMin: 6, repMax: 8, startingWeight: 20, loadType: 'barbell', category: 'upper-compound', muscleGroup: 'chest' },
      { name: 'Incline Dumbbell Press', sets: 3, repMin: 8, repMax: 10, startingWeight: 15, loadType: 'per-hand', category: 'upper-compound', muscleGroup: 'chest' },
      { name: 'Cable Fly (High to Low)', sets: 2, repMin: 10, repMax: 12, startingWeight: 8, loadType: 'per-hand', category: 'isolation', muscleGroup: 'chest' },
      { name: 'Standing Barbell Overhead Press', sets: 3, repMin: 6, repMax: 8, startingWeight: 15, loadType: 'barbell', category: 'upper-compound', muscleGroup: 'shoulders' },
      { name: 'Dumbbell Lateral Raise', sets: 3, repMin: 10, repMax: 15, startingWeight: 6, loadType: 'per-hand', category: 'isolation', muscleGroup: 'shoulders' },
      { name: 'Close-Grip Bench Press', sets: 3, repMin: 8, repMax: 10, startingWeight: 20, loadType: 'barbell', category: 'upper-compound', muscleGroup: 'triceps' },
      { name: 'Rope Pushdown', sets: 2, repMin: 12, repMax: 15, startingWeight: 22, loadType: 'stack', category: 'isolation', muscleGroup: 'triceps' },
    ]),
    day('pull-a', 'Pull A', 'Strength emphasis', [
      { name: 'Barbell Row', sets: 3, repMin: 6, repMax: 10, startingWeight: 25, loadType: 'barbell', category: 'upper-compound', muscleGroup: 'back' },
      { name: 'Lat Pulldown', sets: 3, repMin: 8, repMax: 12, startingWeight: 30, loadType: 'stack', category: 'upper-compound', muscleGroup: 'back' },
      { name: 'Seated Cable Row', sets: 3, repMin: 8, repMax: 12, startingWeight: 30, loadType: 'stack', category: 'upper-compound', muscleGroup: 'back' },
      { name: 'Incline Dumbbell Curl', sets: 3, repMin: 8, repMax: 12, startingWeight: 7.5, loadType: 'per-hand', category: 'isolation', muscleGroup: 'biceps' },
      { name: 'Hammer Curl', sets: 2, repMin: 10, repMax: 12, startingWeight: 12.5, loadType: 'per-hand', category: 'isolation', muscleGroup: 'biceps' },
      { name: 'Barbell Wrist Curl', sets: 2, repMin: 12, repMax: 15, startingWeight: 6, loadType: 'barbell', category: 'isolation', muscleGroup: 'forearms' },
      { name: "Farmer's Carry", sets: 2, repMin: 30, repMax: 45, startingWeight: 30, loadType: 'other', category: 'isolation', muscleGroup: 'forearms', trackingType: 'duration', increment: 2.5, notes: 'Duration in seconds. Weight = total load carried.' },
    ]),
    day('legs-a', 'Legs A', 'Strength emphasis', [
      { name: 'Barbell Squat', sets: 4, repMin: 6, repMax: 10, startingWeight: null, loadType: 'barbell', category: 'lower-compound', muscleGroup: 'quads' },
      { name: 'Leg Press', sets: 3, repMin: 8, repMax: 12, startingWeight: null, loadType: 'stack', category: 'lower-compound', muscleGroup: 'quads' },
      { name: 'Walking Lunges', sets: 2, repMin: 10, repMax: 10, startingWeight: null, loadType: 'per-hand', category: 'lower-compound', muscleGroup: 'quads', unilateral: true, notes: 'Reps per leg. Enter 0 kg for bodyweight.' },
      { name: 'Leg Extension', sets: 2, repMin: 10, repMax: 15, startingWeight: null, loadType: 'stack', category: 'isolation', muscleGroup: 'quads' },
      { name: 'Leg Abduction', sets: 2, repMin: 12, repMax: 20, startingWeight: null, loadType: 'stack', category: 'isolation', muscleGroup: 'glutes' },
      { name: 'Romanian Deadlift', sets: 2, repMin: 8, repMax: 12, startingWeight: null, loadType: 'barbell', category: 'lower-compound', muscleGroup: 'hamstrings' },
    ]),
    day('upper-b', 'Upper Body B', 'Hypertrophy emphasis', [
      { name: 'Incline Barbell Bench Press', sets: 3, repMin: 8, repMax: 10, startingWeight: 20, loadType: 'barbell', category: 'upper-compound', muscleGroup: 'chest' },
      { name: 'Flat Dumbbell Press', sets: 2, repMin: 10, repMax: 12, startingWeight: 15, loadType: 'per-hand', category: 'upper-compound', muscleGroup: 'chest' },
      { name: 'Low-to-High Cable Fly', sets: 2, repMin: 12, repMax: 15, startingWeight: 4, loadType: 'per-hand', category: 'isolation', muscleGroup: 'chest' },
      { name: 'Single-Arm Dumbbell Row', sets: 3, repMin: 8, repMax: 12, startingWeight: 15, loadType: 'per-hand', category: 'upper-compound', muscleGroup: 'back', unilateral: true },
      { name: 'Pull-Ups / Lat Pulldown', sets: 3, repMin: 6, repMax: 10, startingWeight: 30, loadType: 'stack', category: 'upper-compound', muscleGroup: 'back', notes: 'Pull-ups when possible (enter 0 kg for bodyweight), otherwise lat pulldown.' },
      { name: 'Cable Lateral Raise', sets: 2, repMin: 12, repMax: 15, startingWeight: 4, loadType: 'per-hand', category: 'isolation', muscleGroup: 'shoulders', unilateral: true },
      { name: 'Reverse Pec Deck Fly', sets: 2, repMin: 12, repMax: 15, startingWeight: 30, loadType: 'stack', category: 'isolation', muscleGroup: 'shoulders' },
      { name: 'EZ-Bar Skull Crushers', sets: 2, repMin: 10, repMax: 12, startingWeight: 10, loadType: 'barbell', category: 'isolation', muscleGroup: 'triceps' },
      { name: 'Bayesian Cable Curl', sets: 2, repMin: 10, repMax: 15, startingWeight: 15, loadType: 'stack', category: 'isolation', muscleGroup: 'biceps' },
    ]),
    day('legs-b', 'Legs B', 'Hypertrophy emphasis', [
      { name: 'Leg Press', sets: 3, repMin: 10, repMax: 15, startingWeight: null, loadType: 'stack', category: 'lower-compound', muscleGroup: 'quads' },
      { name: 'Romanian Deadlift', sets: 3, repMin: 8, repMax: 12, startingWeight: null, loadType: 'barbell', category: 'lower-compound', muscleGroup: 'hamstrings' },
      { name: 'Walking Lunges', sets: 2, repMin: 10, repMax: 12, startingWeight: null, loadType: 'per-hand', category: 'lower-compound', muscleGroup: 'quads', unilateral: true, notes: 'Reps per leg. Enter 0 kg for bodyweight.' },
      { name: 'Leg Extension', sets: 2, repMin: 12, repMax: 15, startingWeight: null, loadType: 'stack', category: 'isolation', muscleGroup: 'quads' },
      { name: 'Leg Abduction', sets: 2, repMin: 15, repMax: 20, startingWeight: null, loadType: 'stack', category: 'isolation', muscleGroup: 'glutes' },
      { name: 'Seated or Lying Leg Curl', sets: 3, repMin: 10, repMax: 15, startingWeight: null, loadType: 'stack', category: 'isolation', muscleGroup: 'hamstrings' },
    ]),
  ],
  // Sun, Mon, Tue, Wed, Thu, Fri, Sat
  schedule: [null, 'push-a', 'pull-a', 'legs-a', null, 'upper-b', 'legs-b'],
}

export const DEFAULT_SETTINGS: UserSettings = {
  startingBodyWeight: 60,
  currentBodyWeight: 60,
  targetBodyWeight: 80,
  heightCm: null,
  age: null,
  unit: 'kg',
  theme: 'dark',
  restTimerSec: 120,
  proteinMultiplier: 1.8,
  increments: { upperCompound: 2.5, lowerCompound: 5, isolation: 1 },
  weeklyGainMin: 0.15,
  weeklyGainMax: 0.3,
  nutrition: { calories: 2800, carbs: 350, fat: 80, proteinOverride: null },
}
