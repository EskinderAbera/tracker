import { useState } from 'react'
import { ChevronLeft, ChevronRight, History, Plus, SkipForward, StickyNote, Undo2 } from 'lucide-react'
import type { Exercise, ExerciseLog, WeightUnit, WorkoutSet } from '../../types'
import type { Recommendation } from '../../services/progressiveOverload/engine'
import type { LogRef } from '../../services/analytics/exerciseStats'
import { workingSets } from '../../services/analytics/exerciseStats'
import { Badge, Button, Card, TextArea } from '../common/ui'
import { SetRow } from './SetRow'
import { RecommendationBox } from './RecommendationBox'
import { LOAD_LABEL, formatWeight } from '../../utils/units'
import { formatShortDate } from '../../utils/date'
import { rangeLabel, summarizeSets } from '../../utils/format'
import { MUSCLE_LABEL } from '../../services/analytics/exerciseStats'

export function ExerciseLogCard({
  log,
  config,
  previous,
  rec,
  unit,
  prSetIds,
  index,
  total,
  onSetChange,
  onToggleComplete,
  onAddSet,
  onRemoveSet,
  onNotes,
  onToggleSkip,
  onAcceptRec,
  onPrev,
  onNext,
}: {
  log: ExerciseLog
  config: Exercise | undefined
  previous: LogRef | undefined
  rec: Recommendation
  unit: WeightUnit
  prSetIds: Set<string>
  index: number
  total: number
  onSetChange: (setId: string, patch: Partial<WorkoutSet>) => void
  onToggleComplete: (setId: string, placeholder: number | null) => void
  onAddSet: () => void
  onRemoveSet: (setId: string) => void
  onNotes: (notes: string) => void
  onToggleSkip: () => void
  onAcceptRec: () => void
  onPrev: () => void
  onNext: () => void
}) {
  const [dismissed, setDismissed] = useState(false)
  const [showNotes, setShowNotes] = useState(log.notes.length > 0)
  const duration = log.trackingType === 'duration'
  const prevWorking = previous ? workingSets(previous.log) : []
  const workingWeight = config?.workingWeight ?? null
  const suggestedStart = config?.workingWeight ?? config?.startingWeight ?? null
  const doneCount = log.sets.filter((s) => s.completed && !s.isWarmup).length
  const workCount = log.sets.filter((s) => !s.isWarmup).length
  let workIdx = 0

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line px-4 py-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-muted">
              Exercise {index + 1} of {total}
            </div>
            <h2 className="mt-0.5 text-xl font-bold tracking-tight">{log.name}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="accent">
                Target {log.targetSets} × {rangeLabel(log.repMin, log.repMax, duration)}
                {log.unilateral && ' / side'}
              </Badge>
              <Badge>{LOAD_LABEL[log.loadType]}</Badge>
              <Badge>{MUSCLE_LABEL[log.muscleGroup]}</Badge>
              {duration && <Badge tone="info">Timed</Badge>}
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold tabular">
              {doneCount}
              <span className="text-faint">/{workCount}</span>
            </div>
            <div className="text-[11px] text-muted">sets done</div>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl bg-surface-2 px-3 py-2.5 sm:col-span-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">
              <History size={12} /> Previous{previous && ` · ${formatShortDate(previous.session.date)}`}
              {previous && previous.log.exerciseId !== log.exerciseId && <span className="normal-case">({previous.session.workoutName})</span>}
            </div>
            <div className="mt-1 text-sm font-semibold">{previous ? summarizeSets(previous.log, prevWorking, unit) : 'No previous session'}</div>
          </div>
          <div className="rounded-xl bg-surface-2 px-3 py-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted">Working weight</div>
            <div className="mt-1 text-sm font-semibold">
              {workingWeight !== null ? formatWeight(workingWeight, unit) : suggestedStart !== null ? `Start ${formatWeight(suggestedStart, unit)}` : 'Set your weight'}
            </div>
          </div>
        </div>

        {!dismissed && !log.skipped && (
          <div className="mt-3">
            <RecommendationBox
              rec={rec}
              unit={unit}
              workingWeight={workingWeight}
              onAccept={() => {
                onAcceptRec()
                setDismissed(true)
              }}
              onReject={() => setDismissed(true)}
            />
          </div>
        )}
      </div>

      {log.skipped ? (
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <SkipForward className="text-faint" />
          <p className="text-sm text-muted">Exercise skipped. It won't count toward history or progression.</p>
          <Button onClick={onToggleSkip}>
            <Undo2 size={16} /> Undo skip
          </Button>
        </div>
      ) : (
        <div className="px-2 py-3 sm:px-4">
          <div className="grid grid-cols-[2.25rem_1fr_1fr_3.75rem_3rem_1.75rem] gap-1.5 px-1 pb-1 text-[11px] font-medium uppercase tracking-wide text-faint sm:gap-2">
            <span className="text-center">Set</span>
            <span className="text-center">{unit}</span>
            <span className="text-center">{duration ? 'Sec' : log.unilateral ? 'Reps/side' : 'Reps'}</span>
            <span className="text-center">RIR</span>
            <span className="text-center">Done</span>
            <span />
          </div>
          <div className="space-y-1">
            {log.sets.map((s) => {
              const n = s.isWarmup ? 0 : ++workIdx
              const prevSet = !s.isWarmup ? prevWorking[n - 1] : undefined
              // Show last time's value as a hint only when the weight is unchanged;
              // after a weight change, hint the bottom of the range instead.
              const placeholder = prevSet && prevSet.weight === s.weight ? (duration ? prevSet.duration : prevSet.reps) : previous ? log.repMin : null
              return (
                <SetRow
                  key={s.id}
                  index={n}
                  set={s}
                  log={log}
                  unit={unit}
                  placeholderValue={placeholder}
                  isPR={prSetIds.has(s.id)}
                  onChange={(p) => onSetChange(s.id, p)}
                  onToggleComplete={() => onToggleComplete(s.id, placeholder)}
                  onRemove={() => onRemoveSet(s.id)}
                />
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 px-1">
            <Button size="sm" onClick={onAddSet}>
              <Plus size={14} /> Add set
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowNotes((v) => !v)}>
              <StickyNote size={14} /> Notes
            </Button>
            <Button size="sm" variant="ghost" onClick={onToggleSkip} className="ml-auto">
              <SkipForward size={14} /> Skip exercise
            </Button>
          </div>
          {(showNotes || log.notes) && (
            <div className="mt-3 px-1">
              <TextArea placeholder="Form cues, seat setting, how it felt…" value={log.notes} onChange={(e) => onNotes(e.target.value)} />
            </div>
          )}
          {config?.notes && <p className="mt-3 px-1 text-xs text-muted">{config.notes}</p>}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
        <Button variant="ghost" onClick={onPrev} disabled={index === 0}>
          <ChevronLeft size={16} /> Previous
        </Button>
        <Button variant={doneCount >= workCount && workCount > 0 ? 'primary' : 'secondary'} onClick={onNext} disabled={index === total - 1}>
          Next exercise <ChevronRight size={16} />
        </Button>
      </div>
    </Card>
  )
}
