import type { ExerciseLog, WeightUnit, WorkoutSet } from '../types'
import { formatWeight, fmtNum, toDisplay } from './units'

export function setValueLabel(log: Pick<ExerciseLog, 'trackingType' | 'unilateral'>, s: WorkoutSet): string {
  if (log.trackingType === 'duration') return s.duration !== null ? `${s.duration}s` : '—'
  if (s.reps === null) return '—'
  return log.unilateral ? `${s.reps}/side` : String(s.reps)
}

/** Compact summary like "20 kg × 8, 7, 7, 6" (groups consecutive sets by weight). */
export function summarizeSets(log: ExerciseLog, sets: WorkoutSet[], unit: WeightUnit): string {
  if (sets.length === 0) return 'No completed sets'
  const groups: { weight: number | null; values: string[] }[] = []
  for (const s of sets) {
    const v = log.trackingType === 'duration' ? `${s.duration ?? 0}s` : String(s.reps ?? 0)
    const last = groups[groups.length - 1]
    if (last && last.weight === s.weight) last.values.push(v)
    else groups.push({ weight: s.weight, values: [v] })
  }
  const suffix = log.unilateral ? ' /side' : ''
  return groups
    .map((g) => {
      const w = g.weight === null ? 'BW' : g.weight === 0 ? 'BW' : formatWeight(g.weight, unit)
      return `${w} × ${g.values.join(', ')}`
    })
    .join(' · ') + suffix
}

export function rangeLabel(min: number, max: number, duration = false): string {
  const unit = duration ? 's' : ''
  return min === max ? `${min}${unit}` : `${min}–${max}${unit}`
}

export function displayNumber(kg: number | null, unit: WeightUnit): string {
  return kg === null ? '' : fmtNum(toDisplay(kg, unit), 2)
}
