import { useState } from 'react'
import { ArrowDown, ArrowUp, CalendarDays, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Exercise, WorkoutDay } from '../types'
import { useAppData } from '../hooks/useAppData'
import { useFeedback } from '../components/common/Feedback'
import { Badge, Button, Card, CardHeader, EmptyState, Input, PageHeader, Select } from '../components/common/ui'
import { Modal } from '../components/common/Modal'
import { ExerciseEditorModal, newExercise } from '../components/exercises/ExerciseEditorModal'
import { LOAD_SHORT, formatWeight } from '../utils/units'
import { rangeLabel } from '../utils/format'
import { WEEKDAYS, WEEK_ORDER } from '../utils/date'
import { uid } from '../utils/id'
import { cn } from '../utils/cn'

export function ProgramPage() {
  const { data, setProgram, startWorkout } = useAppData()
  const { toast, confirm } = useFeedback()
  const navigate = useNavigate()
  const { program, settings } = data
  const unit = settings.unit
  const todayDayId = program.schedule[new Date().getDay()]
  const [selected, setSelected] = useState<string>(todayDayId ?? program.days[0]?.id ?? '')
  const [editing, setEditing] = useState<{ dayId: string; exercise: Exercise } | null>(null)
  const [dayModal, setDayModal] = useState<{ id?: string; name: string; focus: string } | null>(null)

  const day = program.days.find((d) => d.id === selected) ?? program.days[0]

  const updateDay = (dayId: string, fn: (d: WorkoutDay) => WorkoutDay) =>
    setProgram((p) => ({ ...p, days: p.days.map((d) => (d.id === dayId ? fn(d) : d)) }))

  const move = (dayId: string, i: number, dir: -1 | 1) =>
    updateDay(dayId, (d) => {
      const ex = [...d.exercises]
      const j = i + dir
      if (j < 0 || j >= ex.length) return d
      ;[ex[i], ex[j]] = [ex[j], ex[i]]
      return { ...d, exercises: ex }
    })

  const removeExercise = async (d: WorkoutDay, e: Exercise) => {
    if (!(await confirm({ title: 'Delete exercise?', message: `Remove "${e.name}" from ${d.name}? Past workout history is kept.`, confirmLabel: 'Delete', danger: true }))) return
    updateDay(d.id, (x) => ({ ...x, exercises: x.exercises.filter((y) => y.id !== e.id) }))
    toast('Exercise removed')
  }

  const removeDay = async (d: WorkoutDay) => {
    if (!(await confirm({ title: 'Delete workout day?', message: `Delete "${d.name}" and its ${d.exercises.length} exercises? Past workout history is kept.`, confirmLabel: 'Delete', danger: true }))) return
    setProgram((p) => ({ days: p.days.filter((x) => x.id !== d.id), schedule: p.schedule.map((s) => (s === d.id ? null : s)) }))
    setSelected(program.days.find((x) => x.id !== d.id)?.id ?? '')
    toast('Workout day deleted')
  }

  const saveDay = () => {
    if (!dayModal || !dayModal.name.trim()) return
    if (dayModal.id) {
      updateDay(dayModal.id, (d) => ({ ...d, name: dayModal.name.trim(), focus: dayModal.focus.trim() }))
    } else {
      const id = uid()
      setProgram((p) => ({ ...p, days: [...p.days, { id, name: dayModal.name.trim(), focus: dayModal.focus.trim(), exercises: [] }] }))
      setSelected(id)
    }
    setDayModal(null)
    toast('Workout day saved')
  }

  const start = async (d: WorkoutDay) => {
    if (data.activeWorkout) {
      const ok = await confirm({
        title: 'Workout already in progress',
        message: `"${data.activeWorkout.workoutName}" is still active. Discard it and start ${d.name}?`,
        confirmLabel: 'Discard & start',
        danger: true,
      })
      if (!ok) return
    }
    startWorkout(d.id)
    navigate('/workout')
  }

  return (
    <>
      <PageHeader
        title="Workout Program"
        subtitle="Your weekly split. Edit exercises, rep ranges and working weights."
        actions={
          <Button onClick={() => setDayModal({ name: '', focus: '' })}>
            <Plus size={16} /> New day
          </Button>
        }
      />

      {/* Weekly schedule */}
      <Card className="mb-5">
        <CardHeader title="Weekly schedule" subtitle="Assign a workout to each weekday" icon={<CalendarDays size={18} />} />
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4 sm:p-5 lg:grid-cols-7">
          {WEEK_ORDER.map((wd) => {
            const isToday = wd === new Date().getDay()
            return (
              <div key={wd} className={cn('rounded-xl border p-2.5', isToday ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface-2')}>
                <div className={cn('mb-1.5 text-xs font-semibold', isToday ? 'text-accent' : 'text-muted')}>
                  {WEEKDAYS[wd]}
                  {isToday && ' · Today'}
                </div>
                <Select
                  className="h-9 bg-surface text-xs"
                  value={program.schedule[wd] ?? ''}
                  onChange={(e) =>
                    setProgram((p) => ({ ...p, schedule: p.schedule.map((s, i) => (i === wd ? e.target.value || null : s)) }))
                  }
                  aria-label={`${WEEKDAYS[wd]} workout`}
                >
                  <option value="">Rest</option>
                  {program.days.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Day tabs */}
      <div className="scrollbar-none -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {program.days.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelected(d.id)}
            className={cn(
              'shrink-0 rounded-xl border px-4 py-2 text-sm font-medium transition',
              d.id === day?.id ? 'border-accent bg-accent-soft text-fg' : 'border-line bg-surface text-muted hover:text-fg',
            )}
          >
            {d.name}
            {d.id === todayDayId && <span className="ml-1.5 text-[10px] text-accent">●</span>}
          </button>
        ))}
      </div>

      {!day ? (
        <Card>
          <EmptyState icon={<CalendarDays />} title="No workout days" description="Create a workout day to start building your program." action={<Button variant="primary" onClick={() => setDayModal({ name: '', focus: '' })}><Plus size={16} /> New day</Button>} />
        </Card>
      ) : (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-4 sm:p-5">
            <div>
              <h2 className="text-xl font-bold">{day.name}</h2>
              <p className="text-sm text-muted">
                {day.focus || 'No focus set'} · {day.exercises.length} exercises · {day.exercises.reduce((a, e) => a + e.sets, 0)} sets
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => start(day)} disabled={day.exercises.length === 0}>
                <Play size={16} /> Start
              </Button>
              <Button onClick={() => setDayModal({ id: day.id, name: day.name, focus: day.focus })}>
                <Pencil size={16} /> Rename
              </Button>
              <Button variant="ghost" onClick={() => removeDay(day)} aria-label="Delete day">
                <Trash2 size={16} />
              </Button>
            </div>
          </div>

          {day.exercises.length === 0 ? (
            <EmptyState icon={<Plus />} title="No exercises yet" description="Add the exercises for this day." />
          ) : (
            <ul className="divide-y divide-line">
              {day.exercises.map((e, i) => (
                <li key={e.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="flex flex-col">
                    <button className="rounded p-1 text-faint hover:text-fg disabled:opacity-20" onClick={() => move(day.id, i, -1)} disabled={i === 0} aria-label="Move up">
                      <ArrowUp size={14} />
                    </button>
                    <button className="rounded p-1 text-faint hover:text-fg disabled:opacity-20" onClick={() => move(day.id, i, 1)} disabled={i === day.exercises.length - 1} aria-label="Move down">
                      <ArrowDown size={14} />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{e.name}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <span className="tabular">
                        {e.sets} × {rangeLabel(e.repMin, e.repMax, e.trackingType === 'duration')}
                        {e.unilateral && ' /side'}
                      </span>
                      <span className="text-faint">·</span>
                      <span>
                        {e.workingWeight !== null ? (
                          <>
                            {formatWeight(e.workingWeight, unit)} {LOAD_SHORT[e.loadType]}
                          </>
                        ) : (
                          <span className="text-warn">weight not set</span>
                        )}
                      </span>
                      {e.startingWeight !== null && e.workingWeight !== e.startingWeight && (
                        <Badge>start {formatWeight(e.startingWeight, unit)}</Badge>
                      )}
                    </div>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => setEditing({ dayId: day.id, exercise: e })} aria-label={`Edit ${e.name}`}>
                    <Pencil size={16} />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => removeExercise(day, e)} aria-label={`Delete ${e.name}`}>
                    <Trash2 size={16} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line p-4 sm:p-5">
            <Button onClick={() => setEditing({ dayId: day.id, exercise: newExercise() })}>
              <Plus size={16} /> Add exercise
            </Button>
          </div>
        </Card>
      )}

      {editing && (
        <ExerciseEditorModal
          initial={editing.exercise}
          unit={unit}
          onClose={() => setEditing(null)}
          onSave={(ex) => {
            updateDay(editing.dayId, (d) => {
              const exists = d.exercises.some((x) => x.id === ex.id)
              return { ...d, exercises: exists ? d.exercises.map((x) => (x.id === ex.id ? ex : x)) : [...d.exercises, ex] }
            })
            setEditing(null)
            toast('Exercise saved')
          }}
        />
      )}

      {dayModal && (
        <Modal
          open
          onClose={() => setDayModal(null)}
          title={dayModal.id ? 'Rename workout day' : 'New workout day'}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setDayModal(null)}>Cancel</Button>
              <Button variant="primary" onClick={saveDay} disabled={!dayModal.name.trim()}>Save</Button>
            </>
          }
        >
          <div className="space-y-3">
            <Input placeholder="Name, e.g. Arms Day" value={dayModal.name} onChange={(e) => setDayModal({ ...dayModal, name: e.target.value })} autoFocus />
            <Input placeholder="Focus, e.g. Hypertrophy emphasis" value={dayModal.focus} onChange={(e) => setDayModal({ ...dayModal, focus: e.target.value })} />
          </div>
        </Modal>
      )}
    </>
  )
}
