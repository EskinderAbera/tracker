import { DEFAULT_PROGRAM, DEFAULT_SETTINGS, slugify } from '../../data/workoutProgram'
import type {
  ActiveWorkout,
  AppData,
  BodyWeightEntry,
  NutritionEntry,
  UserSettings,
  WorkoutProgram,
  WorkoutSession,
} from '../../types'

/**
 * Versioned localStorage abstraction.
 *
 * Each slice of app data lives under its own key `gymtracker:v{N}:{slice}` so a
 * write during a workout touches only the active-workout slice. When the schema
 * changes, bump SCHEMA_VERSION and add a step to `migrate()`.
 */
export const SCHEMA_VERSION = 1
const PREFIX = `gymtracker:v${SCHEMA_VERSION}:`
const META_KEY = 'gymtracker:meta'

export type SliceKey = keyof AppData

const KEYS: Record<SliceKey, string> = {
  settings: `${PREFIX}settings`,
  program: `${PREFIX}program`,
  sessions: `${PREFIX}sessions`,
  bodyWeights: `${PREFIX}bodyWeights`,
  nutrition: `${PREFIX}nutrition`,
  activeWorkout: `${PREFIX}activeWorkout`,
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

// ---------- validators / sanitizers ----------

export function sanitizeSettings(v: unknown): UserSettings {
  if (!isObj(v)) return structuredClone(DEFAULT_SETTINGS)
  const d = DEFAULT_SETTINGS
  const num = (x: unknown, fallback: number) => (isNum(x) ? x : fallback)
  const numOrNull = (x: unknown) => (isNum(x) ? x : null)
  const inc = isObj(v.increments) ? v.increments : {}
  const nut = isObj(v.nutrition) ? v.nutrition : {}
  return {
    startingBodyWeight: num(v.startingBodyWeight, d.startingBodyWeight),
    currentBodyWeight: num(v.currentBodyWeight, d.currentBodyWeight),
    targetBodyWeight: num(v.targetBodyWeight, d.targetBodyWeight),
    heightCm: numOrNull(v.heightCm),
    age: numOrNull(v.age),
    unit: v.unit === 'lb' ? 'lb' : 'kg',
    theme: v.theme === 'light' ? 'light' : 'dark',
    restTimerSec: num(v.restTimerSec, d.restTimerSec),
    proteinMultiplier: num(v.proteinMultiplier, d.proteinMultiplier),
    increments: {
      upperCompound: num(inc.upperCompound, d.increments.upperCompound),
      lowerCompound: num(inc.lowerCompound, d.increments.lowerCompound),
      isolation: num(inc.isolation, d.increments.isolation),
    },
    weeklyGainMin: num(v.weeklyGainMin, d.weeklyGainMin),
    weeklyGainMax: num(v.weeklyGainMax, d.weeklyGainMax),
    nutrition: {
      calories: num(nut.calories, d.nutrition.calories),
      carbs: num(nut.carbs, d.nutrition.carbs),
      fat: num(nut.fat, d.nutrition.fat),
      proteinOverride: numOrNull(nut.proteinOverride),
    },
  }
}

function validProgram(v: unknown): v is WorkoutProgram {
  if (!isObj(v) || !Array.isArray(v.days) || !Array.isArray(v.schedule) || v.schedule.length !== 7) return false
  return v.days.every(
    (d) =>
      isObj(d) &&
      isStr(d.id) &&
      isStr(d.name) &&
      Array.isArray(d.exercises) &&
      d.exercises.every((e) => isObj(e) && isStr(e.id) && isStr(e.name) && isNum(e.sets) && isNum(e.repMin) && isNum(e.repMax)),
  )
}

const LOAD_TYPES = ['barbell', 'per-hand', 'stack', 'bodyweight', 'other']
const CATEGORIES = ['upper-compound', 'lower-compound', 'isolation']
const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core']

/** Fill in any missing/invalid exercise fields with safe defaults. */
function sanitizeProgram(p: WorkoutProgram): WorkoutProgram {
  const dayIds = new Set(p.days.map((d) => d.id))
  return {
    days: p.days.map((d) => ({
      id: d.id,
      name: d.name,
      focus: isStr(d.focus) ? d.focus : '',
      exercises: d.exercises.map((e) => {
        const r = e as unknown as Record<string, unknown>
        const numOrNull = (x: unknown) => (isNum(x) ? x : null)
        return {
          id: e.id,
          key: isStr(r.key) && r.key ? r.key : slugify(e.name),
          name: e.name,
          sets: Math.max(1, Math.round(e.sets)),
          repMin: e.repMin,
          repMax: Math.max(e.repMin, e.repMax),
          startingWeight: numOrNull(r.startingWeight),
          workingWeight: numOrNull(r.workingWeight),
          loadType: LOAD_TYPES.includes(r.loadType as string) ? e.loadType : 'other',
          trackingType: r.trackingType === 'duration' ? 'duration' : 'reps',
          category: CATEGORIES.includes(r.category as string) ? e.category : 'isolation',
          muscleGroup: MUSCLES.includes(r.muscleGroup as string) ? e.muscleGroup : 'chest',
          unilateral: r.unilateral === true,
          increment: numOrNull(r.increment),
          notes: isStr(r.notes) ? r.notes : '',
        }
      }),
    })),
    schedule: p.schedule.map((s) => (isStr(s) && dayIds.has(s) ? s : null)),
  }
}

function validSet(s: unknown): boolean {
  return isObj(s) && isStr(s.id) && typeof s.completed === 'boolean'
}

function validLogs(v: unknown): boolean {
  return Array.isArray(v) && v.every((l) => isObj(l) && isStr(l.exerciseId) && isStr(l.name) && Array.isArray(l.sets) && l.sets.every(validSet))
}

function validSession(s: unknown): s is WorkoutSession {
  return isObj(s) && isStr(s.id) && isStr(s.date) && isStr(s.workoutName) && isNum(s.startedAt) && validLogs(s.exercises)
}

function validActive(s: unknown): s is ActiveWorkout {
  return isObj(s) && isStr(s.id) && isStr(s.workoutName) && isNum(s.startedAt) && validLogs(s.exercises) && isNum(s.currentIndex)
}

function validBodyWeight(e: unknown): e is BodyWeightEntry {
  return isObj(e) && isStr(e.id) && isStr(e.date) && isNum(e.weight)
}

function validNutrition(e: unknown): e is NutritionEntry {
  return isObj(e) && isStr(e.id) && isStr(e.date) && isNum(e.calories) && isNum(e.protein) && isNum(e.carbs) && isNum(e.fat)
}

/** Normalise a full AppData-like object; invalid slices / items fall back to defaults. */
export function sanitizeAppData(raw: Partial<Record<SliceKey, unknown>>): AppData {
  const arr = <T,>(v: unknown, guard: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(guard) : [])
  return {
    settings: sanitizeSettings(raw.settings),
    program: validProgram(raw.program) ? sanitizeProgram(raw.program) : structuredClone(DEFAULT_PROGRAM),
    sessions: arr(raw.sessions, validSession).sort((a, b) => a.startedAt - b.startedAt),
    bodyWeights: arr(raw.bodyWeights, validBodyWeight).sort((a, b) => a.date.localeCompare(b.date)),
    nutrition: arr(raw.nutrition, validNutrition),
    activeWorkout: validActive(raw.activeWorkout) ? raw.activeWorkout : null,
  }
}

// ---------- raw localStorage access ----------

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export interface LoadResult {
  data: AppData
  /** Slices that were present but could not be parsed and were reset. */
  corrupted: SliceKey[]
}

function migrate(): void {
  // Placeholder for future schema migrations: read old-version keys, transform,
  // write new-version keys. Version 1 is the first schema, so there is nothing
  // to migrate yet; we just record the version.
  try {
    localStorage.setItem(META_KEY, JSON.stringify({ version: SCHEMA_VERSION }))
  } catch {
    /* storage unavailable */
  }
}

export function loadAppData(): LoadResult {
  migrate()
  const raw: Partial<Record<SliceKey, unknown>> = {}
  const corrupted: SliceKey[] = []
  for (const slice of Object.keys(KEYS) as SliceKey[]) {
    const text = safeGet(KEYS[slice])
    if (text === null) continue
    try {
      raw[slice] = JSON.parse(text)
    } catch {
      corrupted.push(slice)
      // Keep the unreadable payload around so it isn't silently lost.
      try {
        localStorage.setItem(`gymtracker:corrupt:${slice}:${Date.now()}`, text)
      } catch {
        /* ignore */
      }
    }
  }
  if (raw.program !== undefined && !validProgram(raw.program)) corrupted.push('program')
  return { data: sanitizeAppData(raw), corrupted }
}

export function saveSlice<K extends SliceKey>(slice: K, value: AppData[K]): boolean {
  try {
    if (value === null) localStorage.removeItem(KEYS[slice])
    else localStorage.setItem(KEYS[slice], JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function clearAllData(): void {
  try {
    const toRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith('gymtracker:')) toRemove.push(k)
    }
    toRemove.forEach((k) => localStorage.removeItem(k))
  } catch {
    /* ignore */
  }
}

export function defaultAppData(): AppData {
  return sanitizeAppData({})
}
