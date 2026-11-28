import type { Exercise, ExerciseLog, UserSettings, WorkoutSet } from '../../types'
import { workingSets } from '../analytics/exerciseStats'
import { round } from '../../utils/units'

/**
 * Double-progression engine.
 *
 * 1. Each exercise has a rep range [repMin, repMax] (seconds for duration work).
 * 2. Work up within the range at a fixed weight.
 * 3. When EVERY prescribed working set reaches repMax -> increase weight and
 *    restart near repMin.
 * 4. If sets fall below repMin -> hold the weight (slightly short) or reduce
 *    it (clearly short / performance dropped at the same load).
 * 5. Otherwise -> keep the weight and add reps.
 *
 * Pure functions only: no UI, no storage. Recommendations never mutate the
 * user's working weight; the UI asks the user to accept or reject them.
 */

export type RecommendationType =
  | 'increase-weight'
  | 'increase-reps'
  | 'maintain'
  | 'reduce-weight'
  | 'improved'
  | 'start'

export interface Recommendation {
  type: RecommendationType
  title: string
  message: string
  /** Suggested weight for the next session (kg), or null when not applicable (bodyweight / unknown). */
  suggestedWeight: number | null
  /** The weight the analysed session was performed with. */
  basedOnWeight: number | null
  /** Rep (or seconds) target for the next session, e.g. "6" or "7–8". */
  targetLabel: string
  /** Performance improved vs. the session before it. */
  improved: boolean
}

type ProgressionConfig = Pick<Exercise, 'repMin' | 'repMax' | 'sets' | 'category' | 'increment' | 'loadType' | 'trackingType' | 'workingWeight' | 'startingWeight'>

export function incrementFor(ex: Pick<Exercise, 'category' | 'increment'>, settings: UserSettings): number {
  if (ex.increment && ex.increment > 0) return ex.increment
  if (ex.category === 'upper-compound') return settings.increments.upperCompound
  if (ex.category === 'lower-compound') return settings.increments.lowerCompound
  return settings.increments.isolation
}

/** The weight the working sets were done with (most frequent; ties -> heavier). */
export function sessionWorkingWeight(sets: WorkoutSet[]): number | null {
  const counts = new Map<number, number>()
  for (const s of sets) if (s.weight !== null) counts.set(s.weight, (counts.get(s.weight) ?? 0) + 1)
  let best: number | null = null
  let bestCount = 0
  for (const [w, c] of counts) {
    if (c > bestCount || (c === bestCount && best !== null && w > best)) {
      best = w
      bestCount = c
    }
  }
  return best
}

const valueOf = (log: Pick<ExerciseLog, 'trackingType'>, s: WorkoutSet) => (log.trackingType === 'duration' ? s.duration ?? 0 : s.reps ?? 0)

function unitWord(ex: Pick<Exercise, 'trackingType'>) {
  return ex.trackingType === 'duration' ? 'seconds' : 'reps'
}

/**
 * Recommendation for the NEXT session, based on the most recent completed log
 * of this exercise (and the one before it for trend detection).
 */
export function recommend(
  ex: ProgressionConfig,
  last: ExerciseLog | null,
  previous: ExerciseLog | null,
  settings: UserSettings,
): Recommendation {
  const word = unitWord(ex)
  const range = ex.repMin === ex.repMax ? `${ex.repMin}` : `${ex.repMin}–${ex.repMax}`
  const inc = incrementFor(ex, settings)

  const sets = last ? workingSets(last) : []
  if (!last || sets.length === 0) {
    const w = ex.workingWeight ?? ex.startingWeight
    return {
      type: 'start',
      title: 'Establish a baseline',
      message:
        w !== null
          ? `Start at the working weight and aim for ${range} ${word} on every set with good form.`
          : `Pick a weight you can lift for ${range} ${word} with 1–3 reps in reserve.`,
      suggestedWeight: w,
      basedOnWeight: null,
      targetLabel: range,
      improved: false,
    }
  }

  const weight = sessionWorkingWeight(sets)
  // Only sets at the working weight count toward the progression decision.
  const atWeight = weight === null ? sets : sets.filter((s) => s.weight === weight)
  const values = atWeight.map((s) => valueOf(last, s))
  const total = values.reduce((a, b) => a + b, 0)
  const enoughSets = atWeight.length >= ex.sets
  const allAtMax = enoughSets && values.every((v) => v >= ex.repMax)
  const belowMin = values.filter((v) => v < ex.repMin).length
  const avg = total / Math.max(1, values.length)

  // Trend vs the session before, only meaningful at the same weight.
  let improved = false
  let declined = false
  if (previous) {
    const prevSets = workingSets(previous)
    const prevWeight = sessionWorkingWeight(prevSets)
    if (prevWeight === weight) {
      const prevTotal = prevSets.filter((s) => s.weight === prevWeight).reduce((a, s) => a + valueOf(previous, s), 0)
      improved = total > prevTotal
      declined = total < prevTotal
    } else if (weight !== null && prevWeight !== null && weight > prevWeight) {
      improved = true
    }
  }

  const loaded = weight !== null && weight > 0
  const suggestedUp = loaded ? round(weight + inc, 2) : null
  const suggestedDown = loaded ? round(Math.max(0, weight - inc), 2) : null

  if (allAtMax) {
    return {
      type: 'increase-weight',
      title: 'Increase weight',
      message: loaded
        ? `All ${atWeight.length} working sets hit ${ex.repMax} ${word}. If form was solid, add ${round(inc, 2)} kg and aim for ~${ex.repMin} ${word} per set, then build back up.`
        : `All sets hit ${ex.repMax} ${word}. Add external load (or a harder variation) and restart near ${ex.repMin} ${word}.`,
      suggestedWeight: suggestedUp,
      basedOnWeight: weight,
      targetLabel: `${ex.repMin}`,
      improved,
    }
  }

  const clearlyShort = belowMin > atWeight.length / 2 && avg < ex.repMin - (ex.trackingType === 'duration' ? 5 : 1)
  if (belowMin > 0) {
    if (clearlyShort || (declined && belowMin >= 2)) {
      return {
        type: 'reduce-weight',
        title: 'Consider reducing weight',
        message: `${belowMin} of ${atWeight.length} sets fell below ${ex.repMin} ${word}${declined ? ' and performance dropped' : ''}. Drop to a load you can control for ${range} ${word}, or repeat this weight if it was an off day.`,
        suggestedWeight: suggestedDown,
        basedOnWeight: weight,
        targetLabel: range,
        improved,
      }
    }
    return {
      type: 'maintain',
      title: 'Maintain current weight',
      message: `Keep ${loaded ? 'this weight' : 'the same load'} and aim to reach at least ${ex.repMin} ${word} on every set before progressing. Check technique and rest times.`,
      suggestedWeight: weight,
      basedOnWeight: weight,
      targetLabel: range,
      improved,
    }
  }

  // Within the range but not all at the top.
  const next = Math.min(ex.repMax, Math.max(...values) >= ex.repMax ? ex.repMax : Math.max(...values) + (ex.trackingType === 'duration' ? 5 : 1))
  return {
    type: improved ? 'improved' : 'increase-reps',
    title: improved ? 'Performance improved' : 'Increase repetitions',
    message: improved
      ? `More total ${word} than last time at the same weight. Keep the weight and push each set toward ${ex.repMax} ${word}.`
      : `Keep the weight and add ${ex.trackingType === 'duration' ? 'time' : 'a rep'} to one or more sets. Progress to more weight once every set reaches ${ex.repMax}.`,
    suggestedWeight: weight,
    basedOnWeight: weight,
    targetLabel: next >= ex.repMax ? `${ex.repMax}` : `${next}–${ex.repMax}`,
    improved,
  }
}

export const RECOMMENDATION_TONE: Record<RecommendationType, 'up' | 'neutral' | 'down' | 'good' | 'info'> = {
  'increase-weight': 'up',
  'increase-reps': 'neutral',
  maintain: 'neutral',
  'reduce-weight': 'down',
  improved: 'good',
  start: 'info',
}
