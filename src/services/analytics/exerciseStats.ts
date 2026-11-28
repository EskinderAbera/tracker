import type { ExerciseLog, MuscleGroup, PersonalRecord, PersonalRecordType, WorkoutSession, WorkoutSet } from '../../types'
import { round } from '../../utils/units'

/** Completed, non-warm-up sets with a real value. These are the only sets used for progression, PRs and volume. */
export function workingSets(log: Pick<ExerciseLog, 'sets' | 'trackingType'>): WorkoutSet[] {
  return log.sets.filter(
    (s) => s.completed && !s.isWarmup && (log.trackingType === 'duration' ? (s.duration ?? 0) > 0 : (s.reps ?? 0) > 0),
  )
}

export function topWeight(sets: WorkoutSet[]): number | null {
  let best: number | null = null
  for (const s of sets) if (s.weight !== null && (best === null || s.weight > best)) best = s.weight
  return best
}

/** e1RM is only meaningful for loaded, rep-based compound movements in a sensible rep range. */
export function supportsE1rm(log: Pick<ExerciseLog, 'trackingType' | 'category' | 'loadType'>): boolean {
  return log.trackingType === 'reps' && log.category !== 'isolation' && log.loadType !== 'bodyweight'
}

/** Epley formula; limited to 1–12 reps where it is reasonably accurate. */
export function estimate1RM(weight: number | null, reps: number | null): number | null {
  if (!weight || weight <= 0 || !reps || reps < 1 || reps > 12) return null
  if (reps === 1) return weight
  return round(weight * (1 + reps / 30), 1)
}

export function bestE1rm(log: ExerciseLog): number | null {
  if (!supportsE1rm(log)) return null
  let best: number | null = null
  for (const s of workingSets(log)) {
    const e = estimate1RM(s.weight, s.reps)
    if (e !== null && (best === null || e > best)) best = e
  }
  return best
}

export function totalReps(log: ExerciseLog): number {
  if (log.trackingType !== 'reps') return 0
  return workingSets(log).reduce((a, s) => a + (s.reps ?? 0), 0)
}

/**
 * Estimated tonnage. Excluded for duration exercises (carries, hangs) and
 * unloaded sets, since weight × seconds is not a meaningful volume.
 */
export function logVolume(log: ExerciseLog): number {
  if (log.trackingType !== 'reps') return 0
  const handMult = log.loadType === 'per-hand' && !log.unilateral ? 2 : 1
  const sideMult = log.unilateral ? 2 : 1
  return workingSets(log).reduce((a, s) => a + (s.weight && s.weight > 0 ? s.weight * (s.reps ?? 0) * handMult * sideMult : 0), 0)
}

export function sessionStats(session: Pick<WorkoutSession, 'exercises'>) {
  let sets = 0
  let reps = 0
  let volume = 0
  let completedExercises = 0
  for (const log of session.exercises) {
    const ws = workingSets(log)
    if (!log.skipped && ws.length > 0) completedExercises++
    sets += ws.length
    reps += totalReps(log)
    volume += logVolume(log)
  }
  return { sets, reps, volume: Math.round(volume), completedExercises }
}

export interface LogRef {
  session: WorkoutSession
  log: ExerciseLog
}

/**
 * Most recent previous log of the same exercise. Matches the exact exercise
 * slot first (same exercise in the same workout); falls back to the same
 * movement key (e.g. Leg Press performed on another leg day).
 */
export function findPreviousLogs(sessions: WorkoutSession[], exerciseId: string, exerciseKey: string, count = 2): LogRef[] {
  const pick = (match: (l: ExerciseLog) => boolean) => {
    const out: LogRef[] = []
    for (let i = sessions.length - 1; i >= 0 && out.length < count; i--) {
      const log = sessions[i].exercises.find((l) => match(l) && !l.skipped && workingSets(l).length > 0)
      if (log) out.push({ session: sessions[i], log })
    }
    return out
  }
  const exact = pick((l) => l.exerciseId === exerciseId)
  return exact.length > 0 ? exact : pick((l) => l.exerciseKey === exerciseKey)
}

/** All logs for a movement key, oldest first. */
export function exerciseHistory(sessions: WorkoutSession[], key: string): LogRef[] {
  const out: LogRef[] = []
  for (const session of sessions) {
    for (const log of session.exercises) {
      if (log.exerciseKey === key && !log.skipped && workingSets(log).length > 0) out.push({ session, log })
    }
  }
  return out
}

// ---------------- Personal records ----------------

export interface ExerciseRecords {
  key: string
  name: string
  trackingType: ExerciseLog['trackingType']
  loadType: ExerciseLog['loadType']
  unilateral: boolean
  maxWeight: PersonalRecord | null
  e1rm: PersonalRecord | null
  maxDuration: PersonalRecord | null
  /** Best reps at each weight (kg, stringified). */
  repsByWeight: Record<string, PersonalRecord>
}

export interface RecordsResult {
  byKey: Record<string, ExerciseRecords>
  /** Every time a previous best was beaten (first-ever performances set a baseline and are not counted). */
  events: PersonalRecord[]
}

function rec(log: ExerciseLog, session: WorkoutSession, type: PersonalRecordType, value: number, s: WorkoutSet): PersonalRecord {
  return {
    exerciseKey: log.exerciseKey,
    exerciseName: log.name,
    type,
    value,
    weight: s.weight,
    reps: log.trackingType === 'duration' ? s.duration : s.reps,
    date: session.date,
    sessionId: session.id,
  }
}

export function computeRecords(sessions: WorkoutSession[]): RecordsResult {
  const byKey: Record<string, ExerciseRecords> = {}
  const events: PersonalRecord[] = []
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt)

  for (const session of ordered) {
    for (const log of session.exercises) {
      if (log.skipped) continue
      const sets = workingSets(log)
      if (sets.length === 0) continue
      let r = byKey[log.exerciseKey]
      const isFirst = !r
      if (!r) {
        r = byKey[log.exerciseKey] = {
          key: log.exerciseKey,
          name: log.name,
          trackingType: log.trackingType,
          loadType: log.loadType,
          unilateral: log.unilateral,
          maxWeight: null,
          e1rm: null,
          maxDuration: null,
          repsByWeight: {},
        }
      }
      r.name = log.name
      const sessionEvents = new Map<string, PersonalRecord>()
      const note = (p: PersonalRecord, beaten: boolean) => {
        if (!beaten || isFirst) return
        const id = p.type === 'best-reps' ? `${p.type}:${p.weight}` : p.type
        sessionEvents.set(id, p)
      }

      for (const s of sets) {
        if (log.trackingType === 'duration') {
          const d = s.duration ?? 0
          if (!r.maxDuration || d > r.maxDuration.value) {
            const had = r.maxDuration !== null
            r.maxDuration = rec(log, session, 'max-duration', d, s)
            note(r.maxDuration, had)
          }
          continue
        }
        const w = s.weight ?? 0
        const reps = s.reps ?? 0
        if (w > 0 && (!r.maxWeight || w > r.maxWeight.value || (w === r.maxWeight.value && reps > (r.maxWeight.reps ?? 0)))) {
          const had = r.maxWeight !== null && w > r.maxWeight.value
          r.maxWeight = rec(log, session, 'max-weight', w, s)
          note(r.maxWeight, had)
        }
        const wKey = String(w)
        const prevAtW = r.repsByWeight[wKey]
        if (!prevAtW || reps > prevAtW.value) {
          r.repsByWeight[wKey] = rec(log, session, 'best-reps', reps, s)
          note(r.repsByWeight[wKey], prevAtW !== undefined)
        }
        if (supportsE1rm(log)) {
          const e = estimate1RM(s.weight, s.reps)
          if (e !== null && (!r.e1rm || e > r.e1rm.value)) {
            const had = r.e1rm !== null
            r.e1rm = rec(log, session, 'e1rm', e, s)
            note(r.e1rm, had)
          }
        }
      }
      events.push(...sessionEvents.values())
    }
  }
  return { byKey, events }
}

/** Which record types a single set would break, compared with history. Warm-ups never count. */
export function setRecordTypes(records: ExerciseRecords | undefined, log: ExerciseLog, s: WorkoutSet): PersonalRecordType[] {
  if (!records || s.isWarmup || !s.completed) return []
  const out: PersonalRecordType[] = []
  if (log.trackingType === 'duration') {
    if (records.maxDuration && (s.duration ?? 0) > records.maxDuration.value) out.push('max-duration')
    return out
  }
  const w = s.weight ?? 0
  const reps = s.reps ?? 0
  if (reps <= 0) return out
  if (records.maxWeight && w > records.maxWeight.value) out.push('max-weight')
  const prev = records.repsByWeight[String(w)]
  if (prev && reps > prev.value) out.push('best-reps')
  if (supportsE1rm(log) && records.e1rm) {
    const e = estimate1RM(s.weight, s.reps)
    if (e !== null && e > records.e1rm.value) out.push('e1rm')
  }
  return out
}

export const PR_LABEL: Record<PersonalRecordType, string> = {
  'max-weight': 'Heaviest weight',
  'best-reps': 'Rep PR',
  e1rm: 'Est. 1RM',
  'max-duration': 'Longest duration',
}

// ---------------- Muscle-group volume ----------------

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
}

/** Working sets per muscle group for sessions with startedAt in [from, to). */
export function setsPerMuscle(sessions: WorkoutSession[], from: number, to: number): Record<MuscleGroup, number> {
  const out = Object.fromEntries(Object.keys(MUSCLE_LABEL).map((k) => [k, 0])) as Record<MuscleGroup, number>
  for (const s of sessions) {
    if (s.startedAt < from || s.startedAt >= to) continue
    for (const log of s.exercises) {
      if (log.skipped) continue
      out[log.muscleGroup] = (out[log.muscleGroup] ?? 0) + workingSets(log).length
    }
  }
  return out
}
