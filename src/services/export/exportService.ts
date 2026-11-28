import type { AppData, WeightUnit } from '../../types'
import { sanitizeAppData, SCHEMA_VERSION } from '../storage/storage'
import { toDisplay } from '../../utils/units'
import { toISODate } from '../../utils/date'

export const EXPORT_APP_ID = 'gym-tracker-overload'

export interface ExportFile {
  app: string
  schemaVersion: number
  exportedAt: string
  data: AppData
}

export function buildExport(data: AppData): ExportFile {
  return { app: EXPORT_APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data }
}

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportJSON(data: AppData) {
  downloadFile(`gym-tracker-backup-${toISODate()}.json`, JSON.stringify(buildExport(data), null, 2), 'application/json')
}

/** Parse and validate an exported backup. Throws a readable Error when invalid. */
export function parseImport(text: string): AppData {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('File is not valid JSON.')
  }
  if (typeof parsed !== 'object' || parsed === null) throw new Error('Unrecognised backup format.')
  const obj = parsed as Record<string, unknown>
  // Accept our wrapped format, or a bare AppData object.
  const data = (obj.app === EXPORT_APP_ID ? obj.data : obj) as Record<string, unknown> | undefined
  if (!data || typeof data !== 'object' || !('settings' in data || 'sessions' in data || 'program' in data)) {
    throw new Error('This file does not look like a Gym Tracker backup.')
  }
  if (typeof obj.schemaVersion === 'number' && obj.schemaVersion > SCHEMA_VERSION) {
    throw new Error('Backup was created by a newer version of the app.')
  }
  return sanitizeAppData(data)
}

function csvCell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** One row per set. Weights are in the user's display unit. */
export function sessionsToCSV(data: AppData, unit: WeightUnit): string {
  const header = [
    'Date', 'Workout', 'Duration (min)', 'Exercise', 'Load type', 'Set', 'Warm-up',
    `Weight (${unit})`, 'Reps', 'Per side', 'Duration (s)', 'RIR', 'Completed', 'Exercise skipped', 'Exercise notes', 'Workout notes',
  ]
  const rows: string[] = [header.join(',')]
  for (const s of data.sessions) {
    for (const log of s.exercises) {
      const sets = log.sets.length ? log.sets : [null]
      sets.forEach((set, i) => {
        rows.push(
          [
            s.date, s.workoutName, Math.round(s.durationSec / 60), log.name, log.loadType, set ? i + 1 : '',
            set?.isWarmup ?? '', set?.weight != null ? toDisplay(set.weight, unit) : '',
            log.trackingType === 'reps' ? set?.reps ?? '' : '', log.unilateral, log.trackingType === 'duration' ? set?.duration ?? '' : '',
            set?.rir ?? '', set?.completed ?? '', log.skipped, log.notes, s.notes,
          ]
            .map(csvCell)
            .join(','),
        )
      })
    }
  }
  return rows.join('\n')
}

export function exportCSV(data: AppData, unit: WeightUnit) {
  downloadFile(`gym-tracker-history-${toISODate()}.csv`, sessionsToCSV(data, unit), 'text/csv')
}
