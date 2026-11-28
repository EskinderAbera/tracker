import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarCheck, Flag, Play, Timer, Trash2 } from 'lucide-react'
import type { ActiveWorkout, ExerciseLog, WorkoutSession, WorkoutSet } from '../types'
import { useAppData } from '../hooks/useAppData'
import { useRecords } from '../hooks/useDerived'
import { useNow } from '../hooks/useNow'
import { useFeedback } from '../components/common/Feedback'
import { Badge, Button, Card, PageHeader, ProgressBar, TextArea } from '../components/common/ui'
import { ExerciseLogCard } from '../components/workout/ExerciseLogCard'
import { RestTimerBar } from '../components/workout/RestTimerBar'
import { FinishSummaryModal } from '../components/workout/FinishSummaryModal'
import { findPreviousLogs, PR_LABEL, setRecordTypes } from '../services/analytics/exerciseStats'
import { recommend } from '../services/progressiveOverload/engine'
import { emptySet, exerciseStatus } from '../services/workout/session'
import { formatDuration, WEEKDAYS } from '../utils/date'
import { cn } from '../utils/cn'

function WorkoutPicker() {
  const { data, startWorkout } = useAppData()
  const { toast } = useFeedback()
  const todayId = data.program.schedule[new Date().getDay()]
  const days = [...data.program.days].sort((a, b) => (a.id === todayId ? -1 : b.id === todayId ? 1 : 0))
  return (
    <>
      <PageHeader title="Start a workout" subtitle={todayId ? `Today is ${WEEKDAYS[new Date().getDay()]} — scheduled workout is highlighted.` : `Today (${WEEKDAYS[new Date().getDay()]}) is a rest day. You can still start any workout.`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {days.map((d) => {
          const isToday = d.id === todayId
          const scheduled = data.program.schedule.map((s, i) => (s === d.id ? WEEKDAYS[i].slice(0, 3) : null)).filter(Boolean)
          return (
            <Card key={d.id} className={cn('flex flex-col p-5 transition hover:border-faint', isToday && 'border-accent/50 ring-1 ring-accent/30')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">{d.name}</h3>
                  <p className="text-xs text-muted">{d.focus}</p>
                </div>
                {isToday ? <Badge tone="accent">Today</Badge> : scheduled.length > 0 && <Badge>{scheduled.join(', ')}</Badge>}
              </div>
              <ul className="mt-4 flex-1 space-y-1 text-sm text-muted">
                {d.exercises.slice(0, 5).map((e) => (
                  <li key={e.id} className="truncate">· {e.name}</li>
                ))}
                {d.exercises.length > 5 && <li className="text-faint">+{d.exercises.length - 5} more</li>}
              </ul>
              <Button
                className="mt-4 w-full"
                variant={isToday ? 'primary' : 'secondary'}
                disabled={d.exercises.length === 0}
                onClick={() => {
                  startWorkout(d.id)
                  toast(`${d.name} started`)
                }}
              >
                <Play size={16} /> Start {d.name}
              </Button>
            </Card>
          )
        })}
      </div>
    </>
  )
}

export function ActiveWorkoutPage() {
  const { data, updateActive, discardWorkout, finishWorkout, setProgram } = useAppData()
  const { toast, confirm } = useFeedback()
  const records = useRecords()
  const navigate = useNavigate()
  const [finished, setFinished] = useState<WorkoutSession | null>(null)
  const active = data.activeWorkout
  const now = useNow(1000, !!active)
  const { settings, sessions, program } = data
  const unit = settings.unit

  const exerciseIndex = useMemo(() => new Map(program.days.flatMap((d) => d.exercises).map((e) => [e.id, e])), [program])

  const updateLog = useCallback(
    (logIdx: number, fn: (l: ExerciseLog) => ExerciseLog) =>
      updateActive((w) => ({ ...w, exercises: w.exercises.map((l, i) => (i === logIdx ? fn(l) : l)) })),
    [updateActive],
  )
  const stopRest = useCallback(() => updateActive((w) => ({ ...w, rest: null })), [updateActive])

  if (!active) {
    return (
      <>
        <WorkoutPicker />
        {finished && (
          <FinishSummaryModal
            session={finished}
            onClose={() => {
              setFinished(null)
              navigate('/history')
            }}
          />
        )}
      </>
    )
  }

  const idx = Math.min(active.currentIndex, active.exercises.length - 1)
  const log = active.exercises[idx]
  const config = exerciseIndex.get(log.exerciseId)
  const [prev, prevPrev] = findPreviousLogs(sessions, log.exerciseId, log.exerciseKey, 2)
  const rec = recommend(
    config ?? { ...log, sets: log.targetSets, workingWeight: null, startingWeight: null, increment: null },
    prev?.log ?? null,
    prevPrev?.log ?? null,
    settings,
  )
  const recordsForLog = records.byKey[log.exerciseKey]
  const prSetIds = new Set(log.sets.filter((s) => setRecordTypes(recordsForLog, log, s).length > 0).map((s) => s.id))

  const statuses = active.exercises.map(exerciseStatus)
  const doneCount = statuses.filter((s) => s === 'done' || s === 'skipped').length
  const setTotals = active.exercises.reduce(
    (a, l) => (l.skipped ? a : { done: a.done + l.sets.filter((s) => s.completed).length, all: a.all + l.sets.length }),
    { done: 0, all: 0 },
  )

  const go = (i: number) => {
    updateActive((w) => ({ ...w, currentIndex: Math.max(0, Math.min(w.exercises.length - 1, i)) }))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startRest = (sec = settings.restTimerSec) => updateActive((w) => ({ ...w, rest: { endsAt: Date.now() + sec * 1000, total: sec } }))

  const onSetChange = (setId: string, patch: Partial<WorkoutSet>) =>
    updateLog(idx, (l) => {
      const i = l.sets.findIndex((s) => s.id === setId)
      const old = l.sets[i]
      return {
        ...l,
        sets: l.sets.map((s, j) => {
          if (j === i) return { ...s, ...patch }
          // Changing a weight carries forward to later, unfinished sets that had the same weight.
          if ('weight' in patch && j > i && !s.completed && s.weight === old.weight && s.isWarmup === old.isWarmup) return { ...s, weight: patch.weight ?? null }
          return s
        }),
      }
    })

  const onToggleComplete = (setId: string, placeholder: number | null) => {
    const set = log.sets.find((s) => s.id === setId)!
    if (set.completed) return onSetChange(setId, { completed: false })
    const duration = log.trackingType === 'duration'
    const value = duration ? set.duration : set.reps
    const filled = value ?? placeholder
    if (filled === null || filled <= 0) {
      toast(`Enter ${duration ? 'seconds' : 'reps'} for this set first`, 'info')
      return
    }
    const completedSet: WorkoutSet = { ...set, completed: true, ...(duration ? { duration: filled } : { reps: filled }) }
    onSetChange(setId, { completed: true, ...(duration ? { duration: filled } : { reps: filled }) })
    const pr = setRecordTypes(recordsForLog, log, completedSet)
    if (pr.length) toast(`New PR on ${log.name}: ${pr.map((p) => PR_LABEL[p]).join(', ')}!`, 'pr')
    startRest()
  }

  const onAcceptRec = () => {
    const w = rec.suggestedWeight
    if (w === null) return
    updateLog(idx, (l) => ({ ...l, sets: l.sets.map((s) => (s.completed || s.isWarmup ? s : { ...s, weight: w })) }))
    if (config) {
      setProgram((p) => ({
        ...p,
        days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === config.id ? { ...e, workingWeight: w } : e)) })),
      }))
    }
    toast('Recommendation applied')
  }

  const onFinish = async () => {
    const anyDone = active.exercises.some((l) => l.sets.some((s) => s.completed))
    const incomplete = active.exercises.filter((l) => !l.skipped && l.sets.some((s) => !s.completed)).length
    const ok = await confirm({
      title: 'Finish workout?',
      message: !anyDone
        ? 'No sets are marked complete, so nothing will be recorded for progression. Finish anyway?'
        : incomplete > 0
          ? `${incomplete} exercise${incomplete > 1 ? 's have' : ' has'} unfinished sets. Unchecked sets are not saved.`
          : 'Great work. Save this session to your history?',
      confirmLabel: 'Finish & save',
    })
    if (!ok) return
    const s = finishWorkout()
    if (s) {
      setFinished(s)
      toast('Workout saved')
    }
  }

  const onDiscard = async () => {
    const ok = await confirm({ title: 'Discard workout?', message: 'All sets logged in this workout will be lost. This cannot be undone.', confirmLabel: 'Discard', danger: true })
    if (ok) {
      discardWorkout()
      toast('Workout discarded', 'info')
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-accent">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> In progress
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{active.workoutName}</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-2xl font-bold tabular">{formatDuration((now - active.startedAt) / 1000)}</div>
              <div className="text-[11px] text-muted">elapsed</div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <ProgressBar value={setTotals.all ? (setTotals.done / setTotals.all) * 100 : 0} />
          <span className="shrink-0 text-xs text-muted tabular">
            {doneCount}/{active.exercises.length} exercises
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={onFinish}>
            <Flag size={16} /> Finish workout
          </Button>
          <Button onClick={() => startRest()}>
            <Timer size={16} /> Rest {formatDuration(settings.restTimerSec)}
          </Button>
          <Button variant="ghost" onClick={onDiscard} className="ml-auto">
            <Trash2 size={16} /> Discard
          </Button>
        </div>
      </Card>

      {/* Exercise strip */}
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {active.exercises.map((l, i) => (
          <button
            key={l.exerciseId + i}
            onClick={() => go(i)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition',
              i === idx ? 'border-accent bg-accent-soft text-fg' : 'border-line bg-surface text-muted hover:text-fg',
            )}
          >
            <span
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
                statuses[i] === 'done' ? 'bg-accent text-accent-fg' : statuses[i] === 'partial' ? 'bg-info-soft text-info' : statuses[i] === 'skipped' ? 'bg-surface-2 text-faint line-through' : 'bg-surface-2 text-muted',
              )}
            >
              {statuses[i] === 'done' ? '✓' : i + 1}
            </span>
            <span className="max-w-[9rem] truncate">{l.name}</span>
          </button>
        ))}
      </div>

      <ExerciseLogCard
        key={log.exerciseId + idx}
        log={log}
        config={config}
        previous={prev}
        rec={rec}
        unit={unit}
        prSetIds={prSetIds}
        index={idx}
        total={active.exercises.length}
        onSetChange={onSetChange}
        onToggleComplete={onToggleComplete}
        onAddSet={() =>
          updateLog(idx, (l) => {
            const last = l.sets[l.sets.length - 1]
            return { ...l, sets: [...l.sets, emptySet(last?.weight ?? config?.workingWeight ?? null)] }
          })
        }
        onRemoveSet={(id) => updateLog(idx, (l) => ({ ...l, sets: l.sets.filter((s) => s.id !== id) }))}
        onNotes={(notes) => updateLog(idx, (l) => ({ ...l, notes }))}
        onToggleSkip={() => {
          updateLog(idx, (l) => ({ ...l, skipped: !l.skipped }))
          if (!log.skipped && idx < active.exercises.length - 1) go(idx + 1)
        }}
        onAcceptRec={onAcceptRec}
        onPrev={() => go(idx - 1)}
        onNext={() => go(idx + 1)}
      />

      {idx === active.exercises.length - 1 && (
        <Card className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:text-left">
          <CalendarCheck className="text-accent" />
          <div className="flex-1">
            <p className="font-semibold">Last exercise</p>
            <p className="text-sm text-muted">When you're done, finish the workout to save it and see your recommendations.</p>
          </div>
          <Button variant="primary" onClick={onFinish}>
            <Flag size={16} /> Finish workout
          </Button>
        </Card>
      )}

      <Card className="p-4">
        <label className="mb-2 block text-xs font-medium text-muted">Workout notes</label>
        <TextArea
          placeholder="Energy, sleep, anything notable about this session…"
          value={active.notes}
          onChange={(e) => updateActive((w: ActiveWorkout) => ({ ...w, notes: e.target.value }))}
        />
      </Card>

      {active.rest && (
        <RestTimerBar
          rest={active.rest}
          onStop={stopRest}
          onAdjust={(d) =>
            updateActive((w) =>
              w.rest ? { ...w, rest: { endsAt: Math.max(Date.now(), w.rest.endsAt + d * 1000), total: Math.max(15, w.rest.total + d) } } : w,
            )
          }
        />
      )}
      <div className="h-24" />
    </div>
  )
}
