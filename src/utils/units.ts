import type { LoadType, WeightUnit } from '../types'

export const KG_PER_LB = 0.45359237

/** Round to a sensible display precision. */
export function round(n: number, decimals = 1): number {
  const f = 10 ** decimals
  return Math.round(n * f) / f
}

export function toDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? round(kg, 2) : round(kg / KG_PER_LB, 1)
}

export function fromDisplay(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value * KG_PER_LB
}

export function fmtNum(n: number, maxDecimals = 1): string {
  return Number.isInteger(n) ? String(n) : String(round(n, maxDecimals))
}

export function formatWeight(kg: number | null | undefined, unit: WeightUnit, withUnit = true): string {
  if (kg === null || kg === undefined || Number.isNaN(kg)) return '—'
  const v = toDisplay(kg, unit)
  const s = fmtNum(v, unit === 'kg' ? 2 : 1)
  return withUnit ? `${s} ${unit}` : s
}

export const LOAD_LABEL: Record<LoadType, string> = {
  barbell: 'Total incl. bar',
  'per-hand': 'Per hand',
  stack: 'Machine / stack',
  bodyweight: 'Added to bodyweight',
  other: 'Total load',
}

export const LOAD_SHORT: Record<LoadType, string> = {
  barbell: 'total',
  'per-hand': 'each',
  stack: '',
  bodyweight: '+BW',
  other: 'total',
}
