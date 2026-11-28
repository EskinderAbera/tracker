import { describe, expect, it } from 'vitest'
import { sanitizeAppData } from '../storage/storage'
import { parseImport, buildExport, sessionsToCSV } from '../export/exportService'
import { DEFAULT_PROGRAM } from '../../data/workoutProgram'

describe('storage sanitising', () => {
  it('falls back to defaults on garbage', () => {
    const d = sanitizeAppData({ settings: 'nope', program: { days: 3 }, sessions: [{ bad: true }], bodyWeights: [{ id: 'a', date: '2026-01-01', weight: 61 }, null] })
    expect(d.settings.targetBodyWeight).toBe(80)
    expect(d.program.days).toHaveLength(DEFAULT_PROGRAM.days.length)
    expect(d.sessions).toHaveLength(0)
    expect(d.bodyWeights).toHaveLength(1)
  })
  it('round-trips export/import', () => {
    const d = sanitizeAppData({})
    d.bodyWeights.push({ id: 'x', date: '2026-02-01', weight: 62.4 })
    const back = parseImport(JSON.stringify(buildExport(d)))
    expect(back.bodyWeights[0].weight).toBe(62.4)
    expect(back.program.days[0].exercises[0].name).toBe('Barbell Bench Press')
  })
  it('rejects non-backups', () => {
    expect(() => parseImport('{"hello":1}')).toThrow()
    expect(() => parseImport('not json')).toThrow()
  })
  it('CSV has a header', () => {
    expect(sessionsToCSV(sanitizeAppData({}), 'kg').split('\n')[0]).toContain('Exercise')
  })
})
