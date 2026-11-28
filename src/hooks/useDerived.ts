import { useMemo } from 'react'
import { useAppData } from './useAppData'
import { computeRecords } from '../services/analytics/exerciseStats'
import { currentBodyWeight } from '../services/analytics/bodyWeight'

/** Memoised values derived from stored data, shared across pages. */
export function useRecords() {
  const { data } = useAppData()
  return useMemo(() => computeRecords(data.sessions), [data.sessions])
}

export function useBodyWeight() {
  const { data } = useAppData()
  return useMemo(() => currentBodyWeight(data.bodyWeights, data.settings), [data.bodyWeights, data.settings])
}

export function useUnit() {
  return useAppData().data.settings.unit
}
