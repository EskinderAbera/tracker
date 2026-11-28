import { describe, expect, it } from 'vitest'
import { recommend } from '../progressiveOverload/engine'
import { computeRecords, estimate1RM, logVolume, workingSets } from '../analytics/exerciseStats'
import { DEFAULT_SETTINGS } from '../../data/workoutProgram'
import type { ExerciseLog, WorkoutSession } from '../../types'

const cfg = {
  repMin: 8, repMax: 12, sets: 3, category: 'upper-compound' as const, increment: null,
  loadType: 'per-hand' as const, trackingType: 'reps' as const, workingWeight: 15, startingWeight: 15,
}

let n = 0
function log(reps: number[], weight = 15, extra: Partial<ExerciseLog> = {}): ExerciseLog {
  return {
    exerciseId: 'db-press', exerciseKey: 'db-press', name: 'Dumbbell Bench Press', loadType: 'per-hand', trackingType: 'reps',
    category: 'upper-compound', muscleGroup: 'chest', unilateral: false, targetSets: 3, repMin: 8, repMax: 12, notes: '', skipped: false,
    sets: reps.map((r) => ({ id: `s${n++}`, weight, reps: r, duration: null, rir: 2, completed: true, isWarmup: false })),
    ...extra,
  }
}

function session(day: number, logs: ExerciseLog[]): WorkoutSession {
  return { id: `w${day}`, workoutDayId: 'push-a', workoutName: 'Push A', date: `2026-01-${String(day).padStart(2, '0')}`, startedAt: day * 1e6, endedAt: day * 1e6 + 1, durationSec: 3600, exercises: logs, notes: '' }
}

describe('double progression (spec example: 3 × 8–12 @ 15 kg)', () => {
  const s = DEFAULT_SETTINGS
  it('week 1 → 8,8,8: increase reps', () => {
    expect(recommend(cfg, log([8, 8, 8]), null, s).type).toBe('increase-reps')
  })
  it('week 2 → 10,9,8 vs 8,8,8: performance improved, keep weight', () => {
    const r = recommend(cfg, log([10, 9, 8]), log([8, 8, 8]), s)
    expect(r.type).toBe('improved')
    expect(r.suggestedWeight).toBe(15)
  })
  it('week 3 → 12,11,10: keep weight', () => {
    const r = recommend(cfg, log([12, 11, 10]), log([10, 9, 8]), s)
    expect(['improved', 'increase-reps']).toContain(r.type)
    expect(r.suggestedWeight).toBe(15)
  })
  it('week 4 → 12,12,12: increase weight and reset to bottom of range', () => {
    const r = recommend(cfg, log([12, 12, 12]), log([12, 11, 10]), s)
    expect(r.type).toBe('increase-weight')
    expect(r.suggestedWeight).toBe(17.5)
    expect(r.targetLabel).toBe('8')
  })
  it('missing a prescribed set blocks the weight increase', () => {
    expect(recommend(cfg, log([12, 12]), null, s).type).not.toBe('increase-weight')
  })
  it('slightly below minimum → maintain', () => {
    expect(recommend(cfg, log([9, 8, 7]), null, s).type).toBe('maintain')
  })
  it('clearly below minimum → consider reducing', () => {
    const r = recommend(cfg, log([6, 5, 5]), null, s)
    expect(r.type).toBe('reduce-weight')
    expect(r.suggestedWeight).toBe(12.5)
  })
  it('warm-up sets are ignored', () => {
    const l = log([12, 12, 12])
    l.sets.unshift({ id: 'w', weight: 5, reps: 3, duration: null, rir: null, completed: true, isWarmup: true })
    expect(recommend(cfg, l, null, s).type).toBe('increase-weight')
  })
  it('no history → baseline at working weight', () => {
    const r = recommend(cfg, null, null, s)
    expect(r.type).toBe('start')
    expect(r.suggestedWeight).toBe(15)
  })
  it('uses lower-compound and isolation increments', () => {
    expect(recommend({ ...cfg, category: 'lower-compound' }, log([12, 12, 12], 60), null, s).suggestedWeight).toBe(65)
    expect(recommend({ ...cfg, category: 'isolation' }, log([12, 12, 12], 6), null, s).suggestedWeight).toBe(7)
  })
  it('duration exercises progress on seconds', () => {
    const c = { ...cfg, repMin: 30, repMax: 45, sets: 2, trackingType: 'duration' as const, loadType: 'other' as const, category: 'isolation' as const, increment: 2.5 }
    const l = log([0, 0], 30, { trackingType: 'duration' })
    l.sets.forEach((x) => { x.reps = null; x.duration = 45 })
    expect(recommend(c, l, null, s).type).toBe('increase-weight')
    l.sets.forEach((x) => (x.duration = 35))
    expect(recommend(c, l, null, s).type).toBe('increase-reps')
  })
})

describe('records & analytics', () => {
  it('first session is a baseline; later improvements are PRs', () => {
    const sessions = [session(1, [log([8, 8, 8])]), session(8, [log([10, 9, 8])]), session(15, [log([8, 8, 8], 17.5)])]
    const { byKey, events } = computeRecords(sessions)
    expect(byKey['db-press'].maxWeight?.value).toBe(17.5)
    expect(events.filter((e) => e.sessionId === 'w1')).toHaveLength(0)
    expect(events.some((e) => e.sessionId === 'w8' && e.type === 'best-reps')).toBe(true)
    expect(events.some((e) => e.sessionId === 'w15' && e.type === 'max-weight')).toBe(true)
  })
  it('warm-ups never create records', () => {
    const l = log([8])
    l.sets.push({ id: 'x', weight: 100, reps: 5, duration: null, rir: null, completed: true, isWarmup: true })
    const { byKey } = computeRecords([session(1, [log([8])]), session(2, [l])])
    expect(byKey['db-press'].maxWeight?.value).toBe(15)
  })
  it('e1RM (Epley) and volume', () => {
    expect(estimate1RM(100, 5)).toBeCloseTo(116.7, 1)
    expect(estimate1RM(100, 20)).toBeNull()
    expect(logVolume(log([10, 10]))).toBe(15 * 10 * 2 * 2) // per hand × 2 dumbbells
    const carry = log([0], 30, { trackingType: 'duration' })
    carry.sets[0].duration = 40
    expect(logVolume(carry)).toBe(0)
    expect(workingSets(carry)).toHaveLength(1)
  })
})
