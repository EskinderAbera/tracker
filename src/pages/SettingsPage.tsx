import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Database, Download, FileJson, Moon, RotateCcw, Save, Sun, Upload, User, Dumbbell } from 'lucide-react'
import type { UserSettings } from '../types'
import { useAppData } from '../hooks/useAppData'
import { useBodyWeight } from '../hooks/useDerived'
import { useFeedback } from '../components/common/Feedback'
import { Button, Card, CardHeader, Field, NumberInput, PageHeader, Segmented } from '../components/common/ui'
import { exportCSV, exportJSON, parseImport } from '../services/export/exportService'
import { fromDisplay, round, toDisplay } from '../utils/units'
import { toISODate, formatDuration } from '../utils/date'
import { DEFAULT_SETTINGS } from '../data/workoutProgram'

type Draft = {
  startingBodyWeight: number | null
  currentBodyWeight: number | null
  targetBodyWeight: number | null
  heightCm: number | null
  age: number | null
  restTimerSec: number | null
  proteinMultiplier: number | null
  upperCompound: number | null
  lowerCompound: number | null
  isolation: number | null
  weeklyGainMin: number | null
  weeklyGainMax: number | null
}

function toDraft(s: UserSettings, currentBw: number): Draft {
  const d = (kg: number) => toDisplay(kg, s.unit)
  return {
    startingBodyWeight: d(s.startingBodyWeight),
    currentBodyWeight: d(currentBw),
    targetBodyWeight: d(s.targetBodyWeight),
    heightCm: s.heightCm,
    age: s.age,
    restTimerSec: s.restTimerSec,
    proteinMultiplier: s.proteinMultiplier,
    upperCompound: d(s.increments.upperCompound),
    lowerCompound: d(s.increments.lowerCompound),
    isolation: d(s.increments.isolation),
    weeklyGainMin: d(s.weeklyGainMin),
    weeklyGainMax: d(s.weeklyGainMax),
  }
}

export function SettingsPage() {
  const { data, updateSettings, upsertBodyWeight, replaceAll, resetAll } = useAppData()
  const { toast, confirm } = useFeedback()
  const bw = useBodyWeight()
  const { settings } = data
  const unit = settings.unit
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings, bw))
  const [draftUnit, setDraftUnit] = useState(unit)
  const fileRef = useRef<HTMLInputElement>(null)

  // Re-sync the draft if the unit changes (values are shown in the display unit).
  if (draftUnit !== unit) {
    setDraftUnit(unit)
    setDraft(toDraft(settings, bw))
  }

  const set = (k: keyof Draft) => (v: number | null) => setDraft((d) => ({ ...d, [k]: v }))
  const kg = (v: number | null, fallback: number) => (v === null || v <= 0 ? fallback : round(fromDisplay(v, unit), 3))

  const save = () => {
    const next: Partial<UserSettings> = {
      startingBodyWeight: kg(draft.startingBodyWeight, settings.startingBodyWeight),
      targetBodyWeight: kg(draft.targetBodyWeight, settings.targetBodyWeight),
      heightCm: draft.heightCm,
      age: draft.age,
      restTimerSec: Math.max(10, Math.min(900, draft.restTimerSec ?? settings.restTimerSec)),
      proteinMultiplier: draft.proteinMultiplier && draft.proteinMultiplier > 0 ? draft.proteinMultiplier : settings.proteinMultiplier,
      increments: {
        upperCompound: kg(draft.upperCompound, settings.increments.upperCompound),
        lowerCompound: kg(draft.lowerCompound, settings.increments.lowerCompound),
        isolation: kg(draft.isolation, settings.increments.isolation),
      },
      weeklyGainMin: kg(draft.weeklyGainMin, settings.weeklyGainMin),
      weeklyGainMax: kg(draft.weeklyGainMax, settings.weeklyGainMax),
    }
    const newBw = kg(draft.currentBodyWeight, bw)
    next.currentBodyWeight = newBw
    updateSettings(next)
    // Changing current body weight records a weigh-in for today so charts stay consistent.
    if (Math.abs(newBw - bw) > 0.001) upsertBodyWeight({ date: toISODate(), weight: round(newBw, 2), id: data.bodyWeights.find((e) => e.date === toISODate())?.id })
    toast('Settings saved')
  }

  const onImport = async (file: File) => {
    try {
      const text = await file.text()
      const imported = parseImport(text)
      const ok = await confirm({
        title: 'Import backup?',
        message: `This replaces ALL current data with the backup (${imported.sessions.length} workouts, ${imported.bodyWeights.length} weigh-ins, ${imported.nutrition.length} food entries). Consider exporting first.`,
        confirmLabel: 'Replace my data',
        danger: true,
      })
      if (!ok) return
      replaceAll(imported)
      setDraft(toDraft(imported.settings, imported.bodyWeights.at(-1)?.weight ?? imported.settings.currentBodyWeight))
      toast('Backup imported')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Import failed', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const onReset = async () => {
    const ok = await confirm({
      title: 'Reset all data?',
      message: 'This permanently deletes every workout, weigh-in, nutrition entry, program change and setting, and restores the default program. This cannot be undone.',
      confirmLabel: 'Delete everything',
      danger: true,
    })
    if (!ok) return
    resetAll()
    setDraft(toDraft(DEFAULT_SETTINGS, DEFAULT_SETTINGS.currentBodyWeight))
    toast('All data reset', 'info')
  }

  const w = `(${unit})`
  return (
    <>
      <PageHeader
        title="Settings"
        actions={
          <Button variant="primary" onClick={save}>
            <Save size={16} /> Save settings
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile & goal" icon={<User size={18} />} />
          <div className="grid grid-cols-2 gap-3 p-4 sm:p-5">
            <Field label={`Starting body weight ${w}`}><NumberInput value={draft.startingBodyWeight} onChange={set('startingBodyWeight')} /></Field>
            <Field label={`Current body weight ${w}`} hint="Saving logs a weigh-in for today."><NumberInput value={draft.currentBodyWeight} onChange={set('currentBodyWeight')} /></Field>
            <Field label={`Target body weight ${w}`}><NumberInput value={draft.targetBodyWeight} onChange={set('targetBodyWeight')} /></Field>
            <Field label="Height (cm)"><NumberInput value={draft.heightCm} onChange={set('heightCm')} placeholder="—" /></Field>
            <Field label="Age"><NumberInput decimals={false} value={draft.age} onChange={set('age')} placeholder="—" /></Field>
            <Field label="Protein (g per kg)" hint="Recommended 1.6–2.2"><NumberInput value={draft.proteinMultiplier} onChange={set('proteinMultiplier')} /></Field>
            <Field label={`Weekly gain min ${w}`}><NumberInput value={draft.weeklyGainMin} onChange={set('weeklyGainMin')} /></Field>
            <Field label={`Weekly gain max ${w}`}><NumberInput value={draft.weeklyGainMax} onChange={set('weeklyGainMax')} /></Field>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Appearance & units" icon={settings.theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />} />
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">Theme</span>
                <Segmented value={settings.theme} onChange={(theme) => updateSettings({ theme })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-sm">Weight unit</span>
                  <p className="text-xs text-muted">Data is stored in kg and converted for display.</p>
                </div>
                <Segmented value={unit} onChange={(u) => updateSettings({ unit: u })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Training" subtitle="Default weight increments are suggestions, never applied automatically." icon={<Dumbbell size={18} />} />
            <div className="grid grid-cols-2 gap-3 p-4 sm:p-5">
              <Field label="Default rest (seconds)" hint={draft.restTimerSec ? formatDuration(draft.restTimerSec) : undefined}><NumberInput decimals={false} value={draft.restTimerSec} onChange={set('restTimerSec')} /></Field>
              <Field label={`Upper compound ${w}`} hint="Suggested 2–2.5 kg"><NumberInput value={draft.upperCompound} onChange={set('upperCompound')} /></Field>
              <Field label={`Lower compound ${w}`} hint="Suggested 2.5–5 kg"><NumberInput value={draft.lowerCompound} onChange={set('lowerCompound')} /></Field>
              <Field label={`Isolation ${w}`} hint="Suggested 1–2 kg"><NumberInput value={draft.isolation} onChange={set('isolation')} /></Field>
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Program & schedule" icon={<CalendarDays size={18} />} />
          <div className="p-4 sm:p-5">
            <p className="text-sm text-muted">Edit the weekly schedule, workout days, exercise names, sets, rep ranges, starting and working weights, and reorder exercises.</p>
            <Link to="/program" className="mt-3 inline-block">
              <Button><CalendarDays size={16} /> Open program editor</Button>
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="Data & backup" subtitle="Everything is stored only in this browser." icon={<Database size={18} />} />
          <div className="flex flex-wrap gap-2 p-4 sm:p-5">
            <Button onClick={() => { exportJSON(data); toast('Backup downloaded') }}><FileJson size={16} /> Export JSON</Button>
            <Button onClick={() => fileRef.current?.click()}><Upload size={16} /> Import JSON</Button>
            <Button onClick={() => { exportCSV(data, unit); toast('CSV downloaded') }} disabled={data.sessions.length === 0}><Download size={16} /> History CSV</Button>
            <Button variant="danger" onClick={onReset} className="sm:ml-auto"><RotateCcw size={16} /> Reset all data</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
          </div>
        </Card>
      </div>
    </>
  )
}
