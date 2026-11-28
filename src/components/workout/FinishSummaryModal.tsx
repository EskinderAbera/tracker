import { useMemo, useState } from 'react'
import { Clock, Dumbbell, Layers, Repeat, Trophy } from 'lucide-react'
import type { WorkoutSession } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { useFeedback } from '../common/Feedback'
import { Modal } from '../common/Modal'
import { Button } from '../common/ui'
import { RecommendationBox } from './RecommendationBox'
import { computeRecords, findPreviousLogs, PR_LABEL, sessionStats } from '../../services/analytics/exerciseStats'
import { recommend } from '../../services/progressiveOverload/engine'
import { formatDurationWords } from '../../utils/date'
import { fmtNum, formatWeight, toDisplay } from '../../utils/units'

/** Post-workout summary: stats, new PRs and next-session recommendations the user can accept or reject. */
export function FinishSummaryModal({ session, onClose }: { session: WorkoutSession; onClose: () => void }) {
  const { data, setProgram } = useAppData()
  const { toast } = useFeedback()
  const { settings, sessions, program } = data
  const unit = settings.unit
  const [decided, setDecided] = useState<Record<string, 'accepted' | 'rejected'>>({})

  const stats = sessionStats(session)
  const prs = useMemo(() => computeRecords(sessions).events.filter((e) => e.sessionId === session.id), [sessions, session.id])

  const recs = useMemo(() => {
    const before = sessions.filter((s) => s.startedAt < session.startedAt)
    return session.exercises
      .filter((l) => !l.skipped)
      .map((log) => {
        const config = program.days.flatMap((d) => d.exercises).find((e) => e.id === log.exerciseId)
        const [prev] = findPreviousLogs(before, log.exerciseId, log.exerciseKey, 1)
        const base = config ?? { ...log, sets: log.targetSets, workingWeight: null, startingWeight: null, increment: null }
        return { log, config, rec: recommend(base, log, prev?.log ?? null, settings) }
      })
  }, [sessions, session, program, settings])

  const accept = (exerciseId: string, weight: number | null) => {
    if (weight === null) return
    setProgram((p) => ({
      ...p,
      days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === exerciseId ? { ...e, workingWeight: weight } : e)) })),
    }))
    setDecided((d) => ({ ...d, [exerciseId]: 'accepted' }))
    toast(`Working weight set to ${formatWeight(weight, unit)}`)
  }

  return (
    <Modal open onClose={onClose} title="Workout complete 💪" size="lg" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { icon: Clock, label: 'Duration', value: formatDurationWords(session.durationSec) },
          { icon: Dumbbell, label: 'Exercises', value: stats.completedExercises },
          { icon: Layers, label: 'Working sets', value: stats.sets },
          { icon: Repeat, label: 'Volume', value: `${fmtNum(toDisplay(stats.volume, unit), 0)} ${unit}` },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-xl bg-surface-2 p-3">
            <Icon size={16} className="text-accent" />
            <div className="mt-2 text-lg font-bold tabular">{value}</div>
            <div className="text-[11px] text-muted">{label}</div>
          </div>
        ))}
      </div>

      {prs.length > 0 && (
        <div className="mt-4 rounded-xl border border-warn/30 bg-warn-soft p-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-warn">
            <Trophy size={16} /> {prs.length} new personal record{prs.length > 1 ? 's' : ''}
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {prs.map((p, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{p.exerciseName} <span className="text-muted">· {PR_LABEL[p.type]}</span></span>
                <span className="font-semibold tabular">
                  {p.type === 'max-duration' ? `${p.value}s` : p.type === 'best-reps' ? `${p.value} reps @ ${formatWeight(p.weight, unit)}` : formatWeight(p.value, unit)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 className="mb-2 mt-5 text-sm font-semibold">Next session</h3>
      <p className="mb-3 text-xs text-muted">Recommendations never change your working weight automatically — accept the ones you agree with.</p>
      <div className="space-y-2">
        {recs.length === 0 && <p className="text-sm text-muted">No exercises were completed.</p>}
        {recs.map(({ log, config, rec }) => (
          <div key={log.exerciseId}>
            <div className="mb-1 text-xs font-medium text-muted">{log.name}</div>
            {decided[log.exerciseId] ? (
              <div className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
                {decided[log.exerciseId] === 'accepted' ? `✓ Working weight updated to ${formatWeight(rec.suggestedWeight, unit)}` : 'Kept current working weight'}
              </div>
            ) : (
              <RecommendationBox
                rec={rec}
                unit={unit}
                workingWeight={config?.workingWeight ?? null}
                acceptLabel={rec.suggestedWeight !== null ? `Set to ${formatWeight(rec.suggestedWeight, unit)}` : undefined}
                onAccept={config ? () => accept(log.exerciseId, rec.suggestedWeight) : undefined}
                onReject={config && rec.suggestedWeight !== null && rec.suggestedWeight !== config.workingWeight ? () => setDecided((d) => ({ ...d, [log.exerciseId]: 'rejected' })) : undefined}
              />
            )}
          </div>
        ))}
      </div>
    </Modal>
  )
}
