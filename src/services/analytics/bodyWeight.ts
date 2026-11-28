import type { BodyWeightEntry, NutritionEntry, UserSettings } from '../../types'
import { addDays, daysBetween, parseISODate, toISODate } from '../../utils/date'
import { round } from '../../utils/units'

export function sortedEntries(entries: BodyWeightEntry[]): BodyWeightEntry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date))
}

export function currentBodyWeight(entries: BodyWeightEntry[], settings: UserSettings): number {
  const s = sortedEntries(entries)
  return s.length ? s[s.length - 1].weight : settings.currentBodyWeight
}

/** Average of entries in the 7 days ending on `endDate` (inclusive). */
export function weeklyAverage(entries: BodyWeightEntry[], endDate: string = toISODate()): number | null {
  const start = toISODate(addDays(parseISODate(endDate), -6))
  const inRange = entries.filter((e) => e.date >= start && e.date <= endDate)
  if (!inRange.length) return null
  return round(inRange.reduce((a, e) => a + e.weight, 0) / inRange.length, 2)
}

/**
 * Weekly rate of gain (kg/week) from a least-squares fit over the last `days`
 * days. Using a regression smooths out day-to-day water-weight noise.
 */
export function weeklyGainRate(entries: BodyWeightEntry[], days = 28, today: string = toISODate()): number | null {
  const start = toISODate(addDays(parseISODate(today), -days))
  const pts = sortedEntries(entries).filter((e) => e.date >= start && e.date <= today)
  if (pts.length < 2) return null
  const xs = pts.map((p) => daysBetween(pts[0].date, p.date))
  if (xs[xs.length - 1] < 4) return null
  const n = pts.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = pts.reduce((a, p) => a + p.weight, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (pts[i].weight - my)
    den += (xs[i] - mx) ** 2
  }
  if (den === 0) return null
  return round((num / den) * 7, 2)
}

export interface WeightPoint {
  date: string
  weight: number
  avg7: number
}

/** Daily weights with a trailing 7-day moving average. */
export function weightSeries(entries: BodyWeightEntry[]): WeightPoint[] {
  const s = sortedEntries(entries)
  return s.map((e) => {
    const start = toISODate(addDays(parseISODate(e.date), -6))
    const window = s.filter((x) => x.date >= start && x.date <= e.date)
    return { date: e.date, weight: e.weight, avg7: round(window.reduce((a, x) => a + x.weight, 0) / window.length, 2) }
  })
}

export function weightProgress(settings: UserSettings, current: number) {
  const gained = round(current - settings.startingBodyWeight, 2)
  const remaining = round(Math.max(0, settings.targetBodyWeight - current), 2)
  const span = settings.targetBodyWeight - settings.startingBodyWeight
  const pct = span > 0 ? Math.min(100, Math.max(0, (gained / span) * 100)) : 0
  return { gained, remaining, pct: round(pct, 0) }
}

/** Weeks to target at the midpoint of the recommended gain rate. */
export function weeksToTarget(remaining: number, settings: UserSettings): number | null {
  const mid = (settings.weeklyGainMin + settings.weeklyGainMax) / 2
  if (remaining <= 0 || mid <= 0) return null
  return Math.ceil(remaining / mid)
}

export function proteinTarget(settings: UserSettings, bodyWeight: number): number {
  return settings.nutrition.proteinOverride ?? Math.round(bodyWeight * settings.proteinMultiplier)
}

export function nutritionTotals(entries: NutritionEntry[], date: string) {
  return entries
    .filter((e) => e.date === date)
    .reduce(
      (a, e) => ({ calories: a.calories + e.calories, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    )
}
