import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Award, Hourglass, Timer, Trophy } from 'lucide-react'
import { useAppData } from '../hooks/useAppData'
import { useRecords } from '../hooks/useDerived'
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard } from '../components/common/ui'
import { PR_LABEL, type ExerciseRecords } from '../services/analytics/exerciseStats'
import { formatShortDate } from '../utils/date'
import { formatWeight } from '../utils/units'

function DurationRecordCard({ title, icon, record, unit }: { title: string; icon: ReactNode; record: ExerciseRecords | undefined; unit: 'kg' | 'lb' }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-xs font-medium text-muted">
        {title} {icon}
      </div>
      {record?.maxDuration ? (
        <>
          <div className="mt-2 text-2xl font-bold tabular">{record.maxDuration.value}s</div>
          <div className="mt-1 text-xs text-muted">
            {record.maxDuration.weight ? `with ${formatWeight(record.maxDuration.weight, unit)} · ` : ''}
            {formatShortDate(record.maxDuration.date)}
          </div>
        </>
      ) : (
        <div className="mt-2 text-sm text-faint">Not logged yet</div>
      )}
    </Card>
  )
}

export function RecordsPage() {
  const { data } = useAppData()
  const records = useRecords()
  const unit = data.settings.unit
  const all = Object.values(records.byKey)
  const strength = all.filter((r) => r.trackingType === 'reps').sort((a, b) => a.name.localeCompare(b.name))
  const timed = all.filter((r) => r.trackingType === 'duration')
  const find = (re: RegExp) => timed.find((r) => re.test(r.name))
  const recent = useMemo(() => [...records.events].reverse().slice(0, 12), [records.events])
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)

  return (
    <>
      <PageHeader title="Personal Records" subtitle="Working sets only — warm-ups never count toward records." />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total PRs" value={records.events.length} sub="records broken" icon={<Trophy size={16} />} accent />
        <StatCard label="Last 30 days" value={records.events.filter((e) => e.date >= thirtyDaysAgo).length} sub="new PRs" icon={<Award size={16} />} />
        <DurationRecordCard title="Longest Farmer's Carry" icon={<Timer size={14} />} record={find(/farmer/i)} unit={unit} />
        <DurationRecordCard title="Longest Dead Hang" icon={<Hourglass size={14} />} record={find(/hang/i)} unit={unit} />
      </div>

      {all.length === 0 ? (
        <Card>
          <EmptyState icon={<Trophy />} title="No records yet" description="Complete your first workout to set baselines. Beat them next time to earn PRs." />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Strength records" subtitle="Heaviest set, estimated 1RM and best reps at the heaviest weight" />
            <div className="overflow-x-auto p-2 sm:p-3">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="px-3 py-2 font-medium">Exercise</th>
                    <th className="px-3 py-2 font-medium">Heaviest</th>
                    <th className="px-3 py-2 font-medium">Reps @ top weight</th>
                    <th className="px-3 py-2 font-medium">Est. 1RM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {strength.map((r) => {
                    const reps = r.maxWeight ? r.repsByWeight[String(r.maxWeight.value)] : Object.values(r.repsByWeight).sort((a, b) => b.value - a.value)[0]
                    return (
                      <tr key={r.key} className="hover:bg-surface-2/40">
                        <td className="px-3 py-2.5">
                          <Link to={`/progress/${r.key}`} className="font-medium hover:text-accent">{r.name}</Link>
                        </td>
                        <td className="px-3 py-2.5 tabular">
                          {r.maxWeight ? (
                            <>
                              <span className="font-semibold">{formatWeight(r.maxWeight.value, unit)}</span>
                              <span className="text-muted"> × {r.maxWeight.reps}</span>
                              <div className="text-[11px] text-faint">{formatShortDate(r.maxWeight.date)}</div>
                            </>
                          ) : (
                            <span className="text-muted">Bodyweight</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 tabular">
                          {reps ? (
                            <>
                              <span className="font-semibold">{reps.value}{r.unilateral && '/side'}</span>
                              <span className="text-muted"> @ {reps.weight ? formatWeight(reps.weight, unit) : 'BW'}</span>
                            </>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2.5 tabular">{r.e1rm ? <span className="font-semibold">{formatWeight(r.e1rm.value, unit)}</span> : <span className="text-faint">n/a</span>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent PRs" icon={<Trophy size={18} />} />
            {recent.length === 0 ? (
              <EmptyState icon={<Trophy />} title="Baselines set" description="Beat a previous best to earn your first PR." />
            ) : (
              <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
                {recent.map((e, i) => (
                  <li key={i} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{e.exerciseName}</span>
                      <span className="text-[11px] text-faint">{formatShortDate(e.date)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge tone="warn">{PR_LABEL[e.type]}</Badge>
                      <span className="text-xs tabular text-muted">
                        {e.type === 'max-duration'
                          ? `${e.value}s`
                          : e.type === 'best-reps'
                            ? `${e.value} reps @ ${e.weight ? formatWeight(e.weight, unit) : 'BW'}`
                            : e.type === 'e1rm'
                              ? formatWeight(e.value, unit)
                              : `${formatWeight(e.value, unit)} × ${e.reps}`}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  )
}
