import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Clock, Download, History as HistoryIcon, Layers, Repeat, StickyNote, Trash2, Trophy } from 'lucide-react'
import { useAppData } from '../hooks/useAppData'
import { useRecords } from '../hooks/useDerived'
import { useFeedback } from '../components/common/Feedback'
import { Badge, Button, Card, EmptyState, PageHeader, Select } from '../components/common/ui'
import { sessionStats, workingSets } from '../services/analytics/exerciseStats'
import { exportCSV } from '../services/export/exportService'
import { formatDate, formatDurationWords } from '../utils/date'
import { fmtNum, formatWeight, toDisplay } from '../utils/units'
import { setValueLabel } from '../utils/format'
import { cn } from '../utils/cn'

export function HistoryPage() {
  const { data, deleteSession } = useAppData()
  const { toast, confirm } = useFeedback()
  const records = useRecords()
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState<string | null>(null)
  const unit = data.settings.unit

  const types = useMemo(() => [...new Set(data.sessions.map((s) => s.workoutName))], [data.sessions])
  const list = useMemo(
    () => [...data.sessions].reverse().filter((s) => filter === 'all' || s.workoutName === filter),
    [data.sessions, filter],
  )
  const prCount = useMemo(() => {
    const m: Record<string, number> = {}
    records.events.forEach((e) => (m[e.sessionId] = (m[e.sessionId] ?? 0) + 1))
    return m
  }, [records.events])

  const remove = async (id: string, name: string) => {
    if (!(await confirm({ title: 'Delete workout?', message: `Permanently delete this ${name} session from your history? Records and charts will be recalculated.`, confirmLabel: 'Delete', danger: true }))) return
    deleteSession(id)
    toast('Workout deleted')
  }

  return (
    <>
      <PageHeader
        title="Workout History"
        subtitle={`${data.sessions.length} workouts logged`}
        actions={
          <>
            {types.length > 1 && (
              <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 w-auto">
                <option value="all">All workouts</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            )}
            <Button
              onClick={() => {
                exportCSV(data, unit)
                toast('CSV downloaded')
              }}
              disabled={data.sessions.length === 0}
            >
              <Download size={16} /> CSV
            </Button>
          </>
        }
      />

      {list.length === 0 ? (
        <Card>
          <EmptyState icon={<HistoryIcon />} title="No workouts logged yet" description="Finish a workout and it will appear here with every set you logged." action={<Link to="/workout"><Button variant="primary">Start a workout</Button></Link>} />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((s) => {
            const st = sessionStats(s)
            const isOpen = open === s.id
            return (
              <Card key={s.id} className="overflow-hidden">
                <button className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-surface-2/40 sm:p-5" onClick={() => setOpen(isOpen ? null : s.id)}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{s.workoutName}</span>
                      {prCount[s.id] > 0 && (
                        <Badge tone="warn">
                          <Trophy size={11} /> {prCount[s.id]} PR{prCount[s.id] > 1 && 's'}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-muted">{formatDate(s.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted tabular">
                      <span className="flex items-center gap-1"><Clock size={12} /> {formatDurationWords(s.durationSec)}</span>
                      <span className="flex items-center gap-1"><Layers size={12} /> {st.completedExercises} exercises · {st.sets} sets</span>
                      <span className="flex items-center gap-1"><Repeat size={12} /> {st.reps} reps</span>
                      {st.volume > 0 && <span>{fmtNum(toDisplay(st.volume, unit), 0)} {unit}</span>}
                    </div>
                  </div>
                  <ChevronDown size={18} className={cn('shrink-0 text-faint transition', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="border-t border-line px-4 pb-4 sm:px-5">
                    {s.notes && (
                      <p className="mt-3 flex gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted">
                        <StickyNote size={14} className="mt-0.5 shrink-0" /> {s.notes}
                      </p>
                    )}
                    <div className="mt-3 space-y-3">
                      {s.exercises.map((log, i) => {
                        const sets = workingSets(log)
                        const warmups = log.sets.filter((x) => x.isWarmup && x.completed)
                        return (
                          <div key={i} className="rounded-xl border border-line p-3">
                            <div className="flex items-center justify-between gap-2">
                              <Link to={`/progress/${log.exerciseKey}`} className="font-medium hover:text-accent">{log.name}</Link>
                              {log.skipped ? <Badge>Skipped</Badge> : <span className="text-xs text-muted">{sets.length} sets{warmups.length > 0 && ` + ${warmups.length} warm-up`}</span>}
                            </div>
                            {!log.skipped && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {log.sets.map((set, j) => (
                                  <span key={j} className={cn('rounded-lg px-2 py-1 text-xs tabular', set.isWarmup ? 'bg-warn-soft text-warn' : 'bg-surface-2')}>
                                    {set.isWarmup && 'W · '}
                                    {set.weight ? formatWeight(set.weight, unit) : 'BW'} × {setValueLabel(log, set)}
                                    {set.rir !== null && <span className="text-faint"> @{set.rir}</span>}
                                  </span>
                                ))}
                              </div>
                            )}
                            {log.notes && <p className="mt-2 text-xs text-muted">{log.notes}</p>}
                          </div>
                        )
                      })}
                    </div>
                    <div className="mt-4 flex justify-end">
                      <Button variant="danger" size="sm" onClick={() => remove(s.id, s.workoutName)}>
                        <Trash2 size={14} /> Delete workout
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
