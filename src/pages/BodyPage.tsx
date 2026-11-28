import { useState } from 'react'
import { Check, Flame, Pencil, Plus, Scale, Trash2, X } from 'lucide-react'
import type { BodyWeightEntry, NutritionEntry } from '../types'
import { useAppData } from '../hooks/useAppData'
import { useBodyWeight } from '../hooks/useDerived'
import { useFeedback } from '../components/common/Feedback'
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, NumberInput, PageHeader, ProgressBar, StatCard } from '../components/common/ui'
import { BodyWeightChart } from '../components/charts/BodyWeightChart'
import { nutritionTotals, proteinTarget, weeklyAverage, weeklyGainRate, weeksToTarget, weightProgress, weightSeries } from '../services/analytics/bodyWeight'
import { addDays, formatDate, formatShortDate, parseISODate, toISODate } from '../utils/date'
import { fmtNum, formatWeight, fromDisplay, round, toDisplay } from '../utils/units'

function WeightSection() {
  const { data, upsertBodyWeight, deleteBodyWeight } = useAppData()
  const { toast, confirm } = useFeedback()
  const { settings, bodyWeights } = data
  const unit = settings.unit
  const bw = useBodyWeight()
  const [date, setDate] = useState(toISODate())
  const [weight, setWeight] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editVal, setEditVal] = useState<number | null>(null)
  const [showAll, setShowAll] = useState(false)

  const progress = weightProgress(settings, bw)
  const avg = weeklyAverage(bodyWeights)
  const rate = weeklyGainRate(bodyWeights)
  const weeks = weeksToTarget(progress.remaining, settings)
  const series = weightSeries(bodyWeights)
  const entries = [...bodyWeights].reverse()

  const rateTone = rate === null ? 'neutral' : rate < settings.weeklyGainMin ? 'warn' : rate > settings.weeklyGainMax ? 'danger' : 'accent'
  const rateMsg =
    rate === null
      ? 'Log at least a few days over a week to calculate your rate.'
      : rate < settings.weeklyGainMin
        ? 'Below target — consider adding ~150–250 kcal per day.'
        : rate > settings.weeklyGainMax
          ? 'Faster than target — some of this may be fat. Consider trimming ~100–200 kcal.'
          : 'On track for a lean bulk.'

  const add = () => {
    if (weight === null || weight <= 0) return
    const existing = bodyWeights.find((e) => e.date === date)
    upsertBodyWeight({ id: existing?.id, date, weight: round(fromDisplay(weight, unit), 2), note: note.trim() || undefined })
    setWeight(null)
    setNote('')
    toast(existing ? 'Weight entry updated' : 'Weight logged')
  }

  const saveEdit = (e: BodyWeightEntry) => {
    if (editVal === null || editVal <= 0) return
    upsertBodyWeight({ ...e, weight: round(fromDisplay(editVal, unit), 2) })
    setEditId(null)
    toast('Entry updated')
  }

  return (
    <section className="mb-8">
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Current weight" value={formatWeight(bw, unit)} sub={avg !== null ? `7-day avg ${formatWeight(avg, unit)}` : undefined} icon={<Scale size={16} />} accent />
        <StatCard label="Total gained" value={`${progress.gained >= 0 ? '+' : ''}${formatWeight(progress.gained, unit)}`} sub={`from ${formatWeight(settings.startingBodyWeight, unit)}`} />
        <StatCard label="Remaining to target" value={formatWeight(progress.remaining, unit)} sub={weeks ? `≈ ${weeks} weeks at target rate` : 'Target reached 🎉'} />
        <Card className="p-4">
          <div className="text-xs font-medium text-muted">Weekly gain rate</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular">{rate === null ? '—' : `${rate >= 0 ? '+' : ''}${formatWeight(rate, unit)}`}</span>
            <span className="text-xs text-muted">/wk</span>
          </div>
          <div className="mt-1">
            <Badge tone={rateTone as 'neutral'}>
              Target {formatWeight(settings.weeklyGainMin, unit, false)}–{formatWeight(settings.weeklyGainMax, unit)}/wk
            </Badge>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Weight trend" subtitle={rateMsg} icon={<Scale size={18} />} />
          <div className="px-4 pt-4 sm:px-5">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>{formatWeight(settings.startingBodyWeight, unit)}</span>
              <span className="font-medium text-fg">{progress.pct}% to goal</span>
              <span>{formatWeight(settings.targetBodyWeight, unit)}</span>
            </div>
            <ProgressBar value={progress.pct} />
          </div>
          <div className="p-4 sm:p-5">
            {series.length >= 2 ? (
              <BodyWeightChart points={series} target={settings.targetBodyWeight} unit={unit} />
            ) : (
              <EmptyState icon={<Scale />} title="Log a few weigh-ins" description="Weigh yourself in the morning, after the bathroom, before eating. Two or more entries draw the trend." />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Log weight" />
          <div className="space-y-3 p-4 sm:p-5">
            <Field label="Date">
              <Input type="date" value={date} max={toISODate()} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={`Weight (${unit})`}>
              <NumberInput className="h-12 text-lg font-semibold" value={weight} onChange={setWeight} placeholder={fmtNum(toDisplay(bw, unit))} onKeyDown={(e) => e.key === 'Enter' && add()} />
            </Field>
            <Field label="Note (optional)">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. after a high-carb day" />
            </Field>
            <Button variant="primary" className="w-full" onClick={add} disabled={weight === null}>
              <Plus size={16} /> {bodyWeights.some((e) => e.date === date) ? 'Update entry' : 'Save entry'}
            </Button>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Weight log" subtitle={`${bodyWeights.length} entries`} />
        {entries.length === 0 ? (
          <EmptyState icon={<Scale />} title="No entries yet" />
        ) : (
          <>
            <ul className="divide-y divide-line px-4 sm:px-5">
              {(showAll ? entries : entries.slice(0, 10)).map((e, i) => {
                const prev = entries[i + 1]
                const diff = prev ? round(e.weight - prev.weight, 2) : null
                return (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{formatDate(e.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
                      {e.note && <div className="truncate text-xs text-muted">{e.note}</div>}
                    </div>
                    {editId === e.id ? (
                      <>
                        <NumberInput className="h-9 w-24" value={editVal} onChange={setEditVal} autoFocus onKeyDown={(k) => k.key === 'Enter' && saveEdit(e)} />
                        <Button size="icon" variant="subtle" onClick={() => saveEdit(e)} aria-label="Save"><Check size={16} /></Button>
                        <Button size="icon" variant="ghost" onClick={() => setEditId(null)} aria-label="Cancel"><X size={16} /></Button>
                      </>
                    ) : (
                      <>
                        {diff !== null && diff !== 0 && <span className={`text-xs tabular ${diff > 0 ? 'text-accent' : 'text-warn'}`}>{diff > 0 ? '+' : ''}{fmtNum(toDisplay(diff, unit), 2)}</span>}
                        <span className="w-20 text-right font-semibold tabular">{formatWeight(e.weight, unit)}</span>
                        <Button size="icon" variant="ghost" onClick={() => { setEditId(e.id); setEditVal(toDisplay(e.weight, unit)) }} aria-label="Edit"><Pencil size={15} /></Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete"
                          onClick={async () => {
                            if (await confirm({ title: 'Delete entry?', message: `Delete the weigh-in from ${formatShortDate(e.date)}?`, confirmLabel: 'Delete', danger: true })) {
                              deleteBodyWeight(e.id)
                              toast('Entry deleted')
                            }
                          }}
                        >
                          <Trash2 size={15} />
                        </Button>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
            {entries.length > 10 && (
              <div className="border-t border-line p-3 text-center">
                <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Show less' : `Show all ${entries.length}`}</Button>
              </div>
            )}
          </>
        )}
      </Card>
    </section>
  )
}

const emptyFood = { label: '', calories: null as number | null, protein: null as number | null, carbs: null as number | null, fat: null as number | null }

function NutritionSection() {
  const { data, addNutrition, updateNutrition, deleteNutrition, updateSettings } = useAppData()
  const { toast, confirm } = useFeedback()
  const { settings } = data
  const bw = useBodyWeight()
  const [date, setDate] = useState(toISODate())
  const [form, setForm] = useState(emptyFood)
  const [editing, setEditing] = useState<string | null>(null)
  const [targetsOpen, setTargetsOpen] = useState(false)

  const totals = nutritionTotals(data.nutrition, date)
  const pTarget = proteinTarget(settings, bw)
  const dayEntries = data.nutrition.filter((e) => e.date === date)
  const t = settings.nutrition

  const last7 = Array.from({ length: 7 }, (_, i) => toISODate(addDays(parseISODate(toISODate()), -i))).map((d) => ({ d, ...nutritionTotals(data.nutrition, d) }))

  const submit = () => {
    const entry = { date, label: form.label.trim() || 'Meal', calories: form.calories ?? 0, protein: form.protein ?? 0, carbs: form.carbs ?? 0, fat: form.fat ?? 0 }
    if (!entry.calories && !entry.protein && !entry.carbs && !entry.fat) return toast('Enter at least one value', 'info')
    if (editing) {
      updateNutrition({ ...entry, id: editing })
      toast('Entry updated')
    } else {
      addNutrition(entry)
      toast('Food logged')
    }
    setForm(emptyFood)
    setEditing(null)
  }

  const edit = (e: NutritionEntry) => {
    setEditing(e.id)
    setForm({ label: e.label, calories: e.calories, protein: e.protein, carbs: e.carbs, fat: e.fat })
  }

  const macros = [
    { k: 'calories', l: 'Calories', v: totals.calories, t: t.calories, u: 'kcal' },
    { k: 'protein', l: 'Protein', v: totals.protein, t: pTarget, u: 'g' },
    { k: 'carbs', l: 'Carbs', v: totals.carbs, t: t.carbs, u: 'g' },
    { k: 'fat', l: 'Fat', v: totals.fat, t: t.fat, u: 'g' },
  ]

  return (
    <section id="nutrition">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold"><Flame size={20} className="text-accent" /> Nutrition</h2>
          <p className="text-sm text-muted">
            Protein target {pTarget} g = {settings.nutrition.proteinOverride !== null ? 'manual override' : `${settings.proteinMultiplier} g/kg × ${fmtNum(bw, 1)} kg`}
          </p>
        </div>
        <div className="flex gap-2">
          <Input type="date" className="h-10 w-auto" value={date} onChange={(e) => setDate(e.target.value || toISODate())} />
          <Button onClick={() => setTargetsOpen((v) => !v)}>Targets</Button>
        </div>
      </div>

      {targetsOpen && (
        <Card className="mb-5 p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Field label="Calories (kcal)">
              <NumberInput decimals={false} value={t.calories} onChange={(v) => updateSettings({ nutrition: { ...t, calories: v ?? 0 } })} />
            </Field>
            <Field label="Protein (g/kg)" hint="Recommended 1.6–2.2">
              <NumberInput value={settings.proteinMultiplier} onChange={(v) => updateSettings({ proteinMultiplier: v ?? 0 })} />
            </Field>
            <Field label="Protein override (g)" hint="Empty = use g/kg">
              <NumberInput decimals={false} value={t.proteinOverride} onChange={(v) => updateSettings({ nutrition: { ...t, proteinOverride: v } })} placeholder={String(Math.round(bw * settings.proteinMultiplier))} />
            </Field>
            <Field label="Carbs (g)">
              <NumberInput decimals={false} value={t.carbs} onChange={(v) => updateSettings({ nutrition: { ...t, carbs: v ?? 0 } })} />
            </Field>
            <Field label="Fat (g)">
              <NumberInput decimals={false} value={t.fat} onChange={(v) => updateSettings({ nutrition: { ...t, fat: v ?? 0 } })} />
            </Field>
          </div>
        </Card>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {macros.map((m) => {
          const pct = m.t ? (m.v / m.t) * 100 : 0
          return (
            <Card key={m.k} className="p-4">
              <div className="text-xs font-medium text-muted">{m.l}</div>
              <div className="mt-1.5 text-xl font-bold tabular">
                {fmtNum(m.v, 0)}
                <span className="text-sm font-normal text-faint"> / {m.t} {m.u}</span>
              </div>
              <ProgressBar value={pct} className="mt-2" />
              <div className="mt-1 text-[11px] text-muted">{m.v >= m.t ? 'Target reached' : `${fmtNum(m.t - m.v, 0)} ${m.u} left`}</div>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title={editing ? 'Edit entry' : 'Add food'} subtitle={formatDate(date)} />
          <div className="grid grid-cols-2 gap-3 p-4 sm:p-5">
            <Field label="Label" className="col-span-2">
              <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Breakfast, shake, …" />
            </Field>
            {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
              <Field key={k} label={k === 'calories' ? 'Calories' : `${k[0].toUpperCase()}${k.slice(1)} (g)`}>
                <NumberInput className="h-12 text-lg font-semibold" value={form[k]} onChange={(v) => setForm({ ...form, [k]: v })} placeholder="0" />
              </Field>
            ))}
            <div className="col-span-2 flex gap-2">
              <Button variant="primary" className="flex-1" onClick={submit}>
                {editing ? <Check size={16} /> : <Plus size={16} />} {editing ? 'Save changes' : 'Add entry'}
              </Button>
              {editing && (
                <Button variant="ghost" onClick={() => { setEditing(null); setForm(emptyFood) }}>Cancel</Button>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Entries" subtitle={`${dayEntries.length} on ${formatShortDate(date)}`} />
          {dayEntries.length === 0 ? (
            <EmptyState icon={<Flame />} title="Nothing logged" description="Add meals or daily totals — whatever is easiest." />
          ) : (
            <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
              {dayEntries.map((e) => (
                <li key={e.id} className="flex items-center gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.label}</div>
                    <div className="text-xs text-muted tabular">{e.calories} kcal · P {e.protein} · C {e.carbs} · F {e.fat}</div>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => edit(e)} aria-label="Edit"><Pencil size={15} /></Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete"
                    onClick={async () => {
                      if (await confirm({ title: 'Delete entry?', message: `Delete "${e.label}"?`, confirmLabel: 'Delete', danger: true })) {
                        deleteNutrition(e.id)
                        toast('Entry deleted')
                      }
                    }}
                  >
                    <Trash2 size={15} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Last 7 days" />
          <div className="overflow-x-auto p-2 sm:p-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-2 py-1.5 font-medium">Day</th>
                  <th className="px-2 py-1.5 text-right font-medium">kcal</th>
                  <th className="px-2 py-1.5 text-right font-medium">Protein</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {last7.map((r) => (
                  <tr key={r.d} className="cursor-pointer hover:bg-surface-2/50" onClick={() => setDate(r.d)}>
                    <td className="px-2 py-2 text-muted">{formatDate(r.d, { weekday: 'short', day: 'numeric' })}</td>
                    <td className={`px-2 py-2 text-right tabular ${r.calories >= t.calories ? 'text-accent' : ''}`}>{r.calories || '—'}</td>
                    <td className={`px-2 py-2 text-right tabular ${r.protein >= pTarget ? 'text-accent' : ''}`}>{r.protein ? `${fmtNum(r.protein, 0)} g` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </section>
  )
}

export function BodyPage() {
  return (
    <>
      <PageHeader title="Body Weight & Nutrition" subtitle="Lean bulk: aim for a steady 0.15–0.3 kg per week." />
      <WeightSection />
      <NutritionSection />
    </>
  )
}
