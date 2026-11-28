import type { ActiveWorkout, Exercise, ExerciseLog, WorkoutDay, WorkoutSession, WorkoutSet } from '../../types'
import { findPreviousLogs, workingSets } from '../analytics/exerciseStats'
import { sessionWorkingWeight } from '../progressiveOverload/engine'
import { uid } from '../../utils/id'
import { toISODate } from '../../utils/date'

export function emptySet(weight: number | null, isWarmup = false): WorkoutSet {
  return { id: uid(), weight, reps: null, duration: null, rir: null, completed: false, isWarmup }
}

/** Weight to pre-fill: the user's working weight, else last session's working weight. Never a recommendation. */
export function prefillWeight(ex: Exercise, sessions: WorkoutSession[]): number | null {
  if (ex.workingWeight !== null) return ex.workingWeight
  const [last] = findPreviousLogs(sessions, ex.id, ex.key, 1)
  if (last) return sessionWorkingWeight(workingSets(last.log))
  return ex.startingWeight
}

export function logFromExercise(ex: Exercise, sessions: WorkoutSession[]): ExerciseLog {
  const w = prefillWeight(ex, sessions)
  return {
    exerciseId: ex.id,
    exerciseKey: ex.key,
    name: ex.name,
    loadType: ex.loadType,
    trackingType: ex.trackingType,
    category: ex.category,
    muscleGroup: ex.muscleGroup,
    unilateral: ex.unilateral,
    targetSets: ex.sets,
    repMin: ex.repMin,
    repMax: ex.repMax,
    sets: Array.from({ length: ex.sets }, () => emptySet(w)),
    notes: '',
    skipped: false,
  }
}

export function createActiveWorkout(day: WorkoutDay, sessions: WorkoutSession[]): ActiveWorkout {
  return {
    id: uid(),
    workoutDayId: day.id,
    workoutName: day.name,
    date: toISODate(),
    startedAt: Date.now(),
    exercises: day.exercises.map((ex) => logFromExercise(ex, sessions)),
    notes: '',
    currentIndex: 0,
    rest: null,
  }
}

/** Convert the active workout into a saved session. Unfinished sets are dropped. */
export function finalizeWorkout(active: ActiveWorkout, endedAt = Date.now()): WorkoutSession {
  return {
    id: active.id,
    workoutDayId: active.workoutDayId,
    workoutName: active.workoutName,
    date: active.date,
    startedAt: active.startedAt,
    endedAt,
    durationSec: Math.round((endedAt - active.startedAt) / 1000),
    notes: active.notes,
    exercises: active.exercises.map((log) => {
      const sets = log.sets.filter((s) => s.completed)
      return { ...log, sets, skipped: log.skipped || sets.length === 0 }
    }),
  }
}

export function exerciseStatus(log: ExerciseLog): 'skipped' | 'done' | 'partial' | 'todo' {
  if (log.skipped) return 'skipped'
  const done = log.sets.filter((s) => s.completed && !s.isWarmup).length
  const total = log.sets.filter((s) => !s.isWarmup).length
  if (total > 0 && done >= total) return 'done'
  return log.sets.some((s) => s.completed) ? 'partial' : 'todo'
}
