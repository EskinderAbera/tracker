import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Calendar, ChevronRight, Dumbbell, Flame, Moon, Play, Plus, Scale, Target, TrendingUp, Trophy } from 'lucide-react'
import { useAppData } from '../hooks/useAppData'
import { useBodyWeight, useRecords } from '../hooks/useDerived'
import { useFeedback } from '../components/common/Feedback'
import { Button, Card, CardHeader, EmptyState, NumberInput, ProgressBar, StatCard } from '../components/common/ui'
import { BodyWeightChart } from '../components/charts/BodyWeightChart'
import { nutritionTotals, proteinTarget, weeklyAverage, weightProgress, weightSeries } from '../services/analytics/bodyWeight'
import { sessionStats } from '../services/analytics/exerciseStats'
import { formatDurationWords, formatShortDate, startOfWeek, toISODate, WEEKDAYS, WEEK_ORDER } from '../utils/date'
import { fmtNum, formatWeight, fromDisplay, round, toDisplay } from '../utils/units'
import { cn } from '../utils/cn'

export function DashboardPage() {
  const { data, startWorkout, upsertBodyWeight } = useAppData()
  const { toast } = useFeedback()
  const navigate = useNavigate()
  const records = useRecords()
  const bw = useBodyWeight()
  const { settings, sessions, program, bodyWeights, activeWorkout } = data
  const unit = settings.unit
  const [quickWeight, setQuickWeight] = useState<number | null>(null)

  const todayIdx = new Date().getDay()
  const todayDay = program.days.find((d) => d.id === program.schedule[todayIdx])
  const weekStart = startOfWeek().getTime()
  const weekCount = sessions.filter((s) => s.startedAt >= weekStart).length
  const plannedThisWeek = program.schedule.filter(Boolean).length
  const progress = weightProgress(settings, bw)
  const avg = weeklyAverage(bodyWeights)
  const series = weightSeries(bodyWeights)
  const today = toISODate()
  const nut = nutritionTotals(data.nutrition, today)
  const pTarget = proteinTarget(settings, bw)
  const recent = [...sessions].reverse().slice(0, 4)
  const loggedToday = bodyWeights.some((e) => e.date === today)

  const startToday = () => {
    if (activeWorkout) return navigate('/workout')
    if (!todayDay) return navigate('/workout')
    startWorkout(todayDay.id)
    toast(`${todayDay.name} started`)
    navigate('/workout')
  }

  const logWeight = () => {
    if (quickWeight === null || quickWeight <= 0) return
    upsertBodyWeight({ date: today, weight: round(fromDisplay(quickWeight, unit), 2) })
    setQuickWeight(null)
    toast('Body weight logged')
  }

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-muted">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">Let's build some muscle.</h1>
      </div>

      {/* Today hero */}
      <Card className="relative mb-5 overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent opacity-[0.07] blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">Today · {WEEKDAYS[todayIdx]}</div>
            {activeWorkout ? (
              <>
                <h2 className="mt-1 text-2xl font-bold">{activeWorkout.workoutName} in progress</h2>
                <p className="text-sm text-muted">Pick up where you left off.</p>
              </>
            ) : todayDay ? (
              <>
                <h2 className="mt-1 text-2xl font-bold">{todayDay.name}</h2>
                <p className="text-sm text-muted">
                  {todayDay.focus} · {todayDay.exercises.length} exercises · {todayDay.exercises.reduce((a, e) => a + e.sets, 0)} sets
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-1 flex items-center gap-2 text-2xl font-bold">
                  <Moon size={22} className="text-muted" /> Rest day
                </h2>
                <p className="text-sm text-muted">Recover, eat well and hit your protein. You can still start any workout.</p>
              </>
            )}
          </div>
          <Button variant="primary" size="lg" onClick={startToday} className="w-full sm:w-auto">
            <Play size={18} /> {activeWorkout ? 'Resume workout' : todayDay ? "Start today's workout" : 'Choose a workout'}
          </Button>
        </div>
      </Card>

      {/* Summary cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Body weight" value={formatWeight(bw, unit)} sub={avg !== null ? `7-day avg ${formatWeight(avg, unit)}` : 'Log your weight'} icon={<Scale size={16} />} accent />
        <StatCard label="Target" value={formatWeight(settings.targetBodyWeight, unit)} sub={`${formatWeight(progress.remaining, unit)} to go`} icon={<Target size={16} />} />
        <StatCard label="Workouts" value={sessions.length} sub="completed all-time" icon={<Dumbbell size={16} />} />
        <StatCard label="This week" value={`${weekCount}/${plannedThisWeek}`} sub="workouts done" icon={<Calendar size={16} />} />
        <StatCard label="Personal records" value={records.events.length} sub="PRs achieved" icon={<Trophy size={16} />} />
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Weight gain</span>
            <TrendingUp size={16} className="text-faint" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular">
            {progress.gained >= 0 ? '+' : ''}
            {formatWeight(progress.gained, unit)}
          </div>
          <ProgressBar value={progress.pct} className="mt-2" />
          <div className="mt-1 text-xs text-muted">{progress.pct}% of goal</div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Body weight */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Body weight progress"
            subtitle={`${formatWeight(settings.startingBodyWeight, unit)} → ${formatWeight(settings.targetBodyWeight, unit)}`}
            icon={<Scale size={18} />}
            action={
              <Link to="/body" className="flex items-center text-xs font-medium text-muted hover:text-fg">
                Details <ChevronRight size={14} />
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-2 px-4 pt-4 sm:grid-cols-4 sm:px-5">
            {[
              ['Current', formatWeight(bw, unit)],
              ['Target', formatWeight(settings.targetBodyWeight, unit)],
              ['Remaining', formatWeight(progress.remaining, unit)],
              ['Weekly avg', avg !== null ? formatWeight(avg, unit) : '—'],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-surface-2 px-3 py-2">
                <div className="text-[11px] text-muted">{l}</div>
                <div className="font-semibold tabular">{v}</div>
              </div>
            ))}
          </div>
          <div className="p-4 sm:p-5">
            {series.length >= 2 ? (
              <BodyWeightChart points={series} target={settings.targetBodyWeight} unit={unit} height={220} />
            ) : (
              <EmptyState icon={<Scale />} title="Not enough data yet" description="Log your weight on at least two days to see your trend." />
            )}
          </div>
          <div className="flex items-center gap-2 border-t border-line px-4 py-3 sm:px-5">
            <NumberInput
              value={quickWeight}
              onChange={setQuickWeight}
              placeholder={loggedToday ? `Update today (${unit})` : `Today's weight (${unit})`}
              className="h-10 max-w-48"
              onKeyDown={(e) => e.key === 'Enter' && logWeight()}
            />
            <Button variant="subtle" onClick={logWeight} disabled={quickWeight === null}>
              <Plus size={16} /> Log
            </Button>
          </div>
        </Card>

        {/* Weekly schedule */}
        <Card>
          <CardHeader title="Training schedule" subtitle="Push / Pull / Legs + Upper / Legs" icon={<Calendar size={18} />} />
          <ul className="space-y-1.5 p-4 sm:p-5">
            {WEEK_ORDER.map((wd) => {
              const d = program.days.find((x) => x.id === program.schedule[wd])
              const isToday = wd === todayIdx
              const doneThisWeek = d && sessions.some((s) => s.startedAt >= weekStart && s.workoutDayId === d.id && new Date(s.startedAt).getDay() === wd)
              return (
                <li
                  key={wd}
                  className={cn(
                    'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm',
                    isToday ? 'bg-accent text-accent-fg' : 'bg-surface-2',
                  )}
                >
                  <span className={cn('w-24 font-medium', !isToday && 'text-muted')}>{WEEKDAYS[wd]}</span>
                  <span className={cn('flex-1 font-semibold', !d && !isToday && 'font-normal text-faint')}>{d ? d.name : 'Rest'}</span>
                  {doneThisWeek && <span className={cn('text-xs', isToday ? '' : 'text-accent')}>✓</span>}
                </li>
              )
            })}
          </ul>
        </Card>

        {/* Nutrition today */}
        <Card>
          <CardHeader
            title="Nutrition today"
            icon={<Flame size={18} />}
            action={
              <Link to="/body" className="flex items-center text-xs font-medium text-muted hover:text-fg">
                Log food <ChevronRight size={14} />
              </Link>
            }
          />
          <div className="space-y-4 p-4 sm:p-5">
            {[
              { l: 'Calories', v: nut.calories, t: settings.nutrition.calories, u: 'kcal' },
              { l: 'Protein', v: nut.protein, t: pTarget, u: 'g' },
            ].map((x) => (
              <div key={x.l}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-muted">{x.l}</span>
                  <span className="font-semibold tabular">
                    {fmtNum(x.v, 0)} <span className="font-normal text-faint">/ {x.t} {x.u}</span>
                  </span>
                </div>
                <ProgressBar value={x.t ? (x.v / x.t) * 100 : 0} />
              </div>
            ))}
          </div>
        </Card>

        {/* Recent workouts */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent workouts"
            icon={<Dumbbell size={18} />}
            action={
              <Link to="/history" className="flex items-center text-xs font-medium text-muted hover:text-fg">
                All history <ChevronRight size={14} />
              </Link>
            }
          />
          {recent.length === 0 ? (
            <EmptyState icon={<Dumbbell />} title="No workouts yet" description="Your completed workouts will show up here." />
          ) : (
            <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
              {recent.map((s) => {
                const st = sessionStats(s)
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="font-semibold">{s.workoutName}</div>
                      <div className="text-xs text-muted">
                        {formatShortDate(s.date)} · {formatDurationWords(s.durationSec)}
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted tabular">
                      <div>{st.sets} sets · {st.reps} reps</div>
                      <div>{fmtNum(toDisplay(st.volume, unit), 0)} {unit} volume</div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
