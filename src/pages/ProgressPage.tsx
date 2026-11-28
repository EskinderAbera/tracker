import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BarChart3, ChevronLeft, ChevronRight, LineChart, Trophy } from 'lucide-react'
import { useAppData } from '../hooks/useAppData'
import { useRecords } from '../hooks/useDerived'
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Select, StatCard } from '../components/common/ui'
import { MetricLineChart } from '../components/charts/MetricLineChart'
import { BarMetricChart } from '../components/charts/BarMetricChart'
import { bestE1rm, exerciseHistory, MUSCLE_LABEL, setsPerMuscle, supportsE1rm, totalReps, workingSets } from '../services/analytics/exerciseStats'
import { sessionWorkingWeight } from '../services/progressiveOverload/engine'
import { addDays, formatDate, formatShortDate, startOfWeek } from '../utils/date'
import { LOAD_LABEL, fmtNum, formatWeight, toDisplay } from '../utils/units'
import { summarizeSets } from '../utils/format'
import type { MuscleGroup } from '../types'

function MuscleVolumeCard() {
  const { data } = useAppData()
  const [offset, setOffset] = useState(0)
  const start = addDays(startOfWeek(), -7 * offset)
  const end = addDays(start, 7)
  const counts = setsPerMuscle(data.sessions, start.getTime(), end.getTime())
  const chart = (Object.keys(MUSCLE_LABEL) as MuscleGroup[]).map((m) => ({ name: MUSCLE_LABEL[m], value: counts[m] })).filter((d) => d.value > 0 || !['calves', 'core'].includes(d.name.toLowerCase()))
  const total = chart.reduce((a, b) => a + b.value, 0)
  return (
    <Card className="mb-5">
      <CardHeader
        title="Weekly working sets per muscle group"
        subtitle="Hard sets (warm-ups excluded) — a reliable volume measure that works for every exercise type."
        icon={<BarChart3 size={18} />}
      />
      <div className="flex items-center justify-between px-4 pt-3 sm:px-5">
        <Button size="sm" variant="ghost" onClick={() => setOffset((o) => o + 1)}>
          <ChevronLeft size={14} /> Prev
        </Button>
        <div className="text-center text-sm">
          <div className="font-semibold">{offset === 0 ? 'This week' : offset === 1 ? 'Last week' : `Week of ${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}</div>
          <div className="text-xs text-muted">
            {start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – {addDays(end, -1).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {total} sets
          </div>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0}>
          Next <ChevronRight size={14} />
        </Button>
      </div>
      <div className="p-4 sm:p-5">
        {total === 0 ? <EmptyState icon={<BarChart3 />} title="No sets this week" description="Complete a workout to see your weekly volume." /> : <BarMetricChart data={chart} valueLabel="Working sets" />}
      </div>
    </Card>
  )
}

export function ProgressPage() {
  const { key } = useParams()
  const navigate = useNavigate()
  const { data } = useAppData()
  const records = useRecords()
  const unit = data.settings.unit

  const options = useMemo(() => {
    const m = new Map<string, string>()
    data.program.days.forEach((d) => d.exercises.forEach((e) => m.set(e.key, e.name)))
    data.sessions.forEach((s) => s.exercises.forEach((l) => !m.has(l.exerciseKey) && m.set(l.exerciseKey, l.name)))
    return [...m.entries()].map(([k, name]) => ({ key: k, name, logged: !!records.byKey[k] })).sort((a, b) => Number(b.logged) - Number(a.logged) || a.name.localeCompare(b.name))
  }, [data.program, data.sessions, records.byKey])

  const selected = key ?? options.find((o) => o.logged)?.key ?? options[0]?.key
  const history = useMemo(() => (selected ? exerciseHistory(data.sessions, selected) : []), [data.sessions, selected])
  const rec = selected ? records.byKey[selected] : undefined
  const last = history[history.length - 1]
  const isDuration = last?.log.trackingType === 'duration'
  const showE1rm = last ? supportsE1rm(last.log) : false

  const weightData = history
    .map(({ session, log }) => ({ date: session.date, value: toDisplay(sessionWorkingWeight(workingSets(log)) ?? 0, unit) }))
    .filter((d) => d.value > 0)
  const repsData = history.map(({ session, log }) => ({
    date: session.date,
    value: isDuration ? Math.max(...workingSets(log).map((s) => s.duration ?? 0)) : totalReps(log),
  }))
  const e1rmData = history.map(({ session, log }) => ({ date: session.date, value: toDisplay(bestE1rm(log) ?? 0, unit) })).filter((d) => d.value > 0)

  const repsByWeight = rec ? Object.values(rec.repsByWeight).sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0)) : []

  return (
    <>
      <PageHeader title="Exercise Progress" subtitle="Strength trends, estimated 1RM and per-exercise history." />
      <MuscleVolumeCard />

      <Card className="mb-5 p-4 sm:p-5">
        <label className="mb-1.5 block text-xs font-medium text-muted">Exercise</label>
        <Select value={selected ?? ''} onChange={(e) => navigate(`/progress/${e.target.value}`)}>
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.name}
              {!o.logged ? ' (no data yet)' : ''}
            </option>
          ))}
        </Select>
      </Card>

      {history.length === 0 ? (
        <Card>
          <EmptyState icon={<LineChart />} title="No history for this exercise" description="Log this exercise in a workout to start tracking its progress." />
        </Card>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Sessions" value={history.length} sub={`since ${formatShortDate(history[0].session.date)}`} />
            {isDuration ? (
              <StatCard label="Longest set" value={`${rec?.maxDuration?.value ?? 0}s`} sub={rec?.maxDuration ? formatShortDate(rec.maxDuration.date) : undefined} icon={<Trophy size={16} />} accent />
            ) : (
              <StatCard label="Heaviest" value={rec?.maxWeight ? formatWeight(rec.maxWeight.value, unit) : 'BW'} sub={rec?.maxWeight ? `${rec.maxWeight.reps} reps · ${formatShortDate(rec.maxWeight.date)}` : undefined} icon={<Trophy size={16} />} accent />
            )}
            <StatCard label={showE1rm ? 'Best est. 1RM' : 'Load type'} value={showE1rm ? (rec?.e1rm ? formatWeight(rec.e1rm.value, unit) : '—') : <span className="text-base">{LOAD_LABEL[last.log.loadType]}</span>} sub={showE1rm ? 'Epley formula' : undefined} />
            <StatCard label="Last session" value={<span className="text-base">{summarizeSets(last.log, workingSets(last.log), unit)}</span>} sub={formatShortDate(last.session.date)} />
          </div>

          <div className="mb-5 grid gap-5 lg:grid-cols-2">
            {weightData.length > 0 && (
              <Card>
                <CardHeader title="Working weight" subtitle={`${LOAD_LABEL[last.log.loadType]} (${unit})`} />
                <div className="p-4 sm:p-5">
                  <MetricLineChart id="w" data={weightData} label="Weight" format={(v) => `${fmtNum(v, 2)} ${unit}`} />
                </div>
              </Card>
            )}
            <Card>
              <CardHeader title={isDuration ? 'Longest set (seconds)' : 'Total reps per session'} subtitle={isDuration ? 'Best hold/carry each session' : `Working sets only${last.log.unilateral ? ', per side' : ''}`} />
              <div className="p-4 sm:p-5">
                <MetricLineChart id="r" data={repsData} label={isDuration ? 'Seconds' : 'Reps'} format={(v) => (isDuration ? `${v}s` : `${v} reps`)} />
              </div>
            </Card>
            {showE1rm && e1rmData.length > 0 && (
              <Card className="lg:col-span-2">
                <CardHeader title="Estimated 1RM" subtitle="Best set each session (Epley, sets of 1–12 reps)" />
                <div className="p-4 sm:p-5">
                  <MetricLineChart id="e" data={e1rmData} label="Est. 1RM" format={(v) => `${fmtNum(v, 1)} ${unit}`} />
                </div>
              </Card>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Session history" />
              <div className="overflow-x-auto p-2 sm:p-3">
                <table className="w-full min-w-[480px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Workout</th>
                      <th className="px-3 py-2 font-medium">Sets</th>
                      {showE1rm && <th className="px-3 py-2 text-right font-medium">e1RM</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[...history].reverse().map(({ session, log }) => (
                      <tr key={session.id}>
                        <td className="whitespace-nowrap px-3 py-2.5 text-muted">{formatDate(session.date)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-muted">{session.workoutName}</td>
                        <td className="px-3 py-2.5 font-medium tabular">{summarizeSets(log, workingSets(log), unit)}</td>
                        {showE1rm && <td className="px-3 py-2.5 text-right tabular">{formatWeight(bestE1rm(log), unit)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            {!isDuration && (
              <Card>
                <CardHeader title="Best reps at each weight" icon={<Trophy size={18} />} />
                <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
                  {repsByWeight.map((r) => (
                    <li key={String(r.weight)} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-medium tabular">{r.weight ? formatWeight(r.weight, unit) : 'Bodyweight'}</span>
                      <span className="tabular">
                        {r.value} reps{rec?.unilateral && '/side'} <span className="text-xs text-faint">· {formatShortDate(r.date)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {rec?.maxWeight && rec.maxWeight.date === last.session.date && (
                  <div className="px-4 pb-4 sm:px-5">
                    <Badge tone="warn">
                      <Trophy size={11} /> Weight PR set last session
                    </Badge>
                  </div>
                )}
              </Card>
            )}
          </div>
        </>
      )}
    </>
  )
}
