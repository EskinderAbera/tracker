import { useState } from 'react'
import type { Exercise, ExerciseCategory, LoadType, MuscleGroup, TrackingType, WeightUnit } from '../../types'
import { Modal } from '../common/Modal'
import { Button, Field, Input, NumberInput, Select, TextArea } from '../common/ui'
import { LOAD_LABEL, fromDisplay, round, toDisplay } from '../../utils/units'
import { MUSCLE_LABEL } from '../../services/analytics/exerciseStats'
import { slugify } from '../../data/workoutProgram'
import { uid } from '../../utils/id'

export function newExercise(): Exercise {
  return {
    id: uid(),
    key: '',
    name: '',
    sets: 3,
    repMin: 8,
    repMax: 12,
    startingWeight: null,
    workingWeight: null,
    loadType: 'stack',
    trackingType: 'reps',
    category: 'isolation',
    muscleGroup: 'chest',
    unilateral: false,
    increment: null,
    notes: '',
  }
}

export function ExerciseEditorModal({
  initial,
  unit,
  onSave,
  onClose,
}: {
  initial: Exercise
  unit: WeightUnit
  onSave: (e: Exercise) => void
  onClose: () => void
}) {
  const [ex, setEx] = useState<Exercise>(initial)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof Exercise>(k: K, v: Exercise[K]) => setEx((e) => ({ ...e, [k]: v }))
  const isNew = !initial.name
  const duration = ex.trackingType === 'duration'
  const w = (kg: number | null) => (kg === null ? null : toDisplay(kg, unit))
  const kg = (v: number | null) => (v === null ? null : round(fromDisplay(v, unit), 3))

  const save = () => {
    if (!ex.name.trim()) return setError('Name is required.')
    if (ex.sets < 1 || ex.sets > 20) return setError('Sets must be between 1 and 20.')
    if (ex.repMin < 1 || ex.repMax < ex.repMin) return setError(`The ${duration ? 'duration' : 'rep'} range is invalid (min must be ≥ 1 and ≤ max).`)
    const name = ex.name.trim()
    onSave({ ...ex, name, key: ex.key || slugify(name) })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Add exercise' : `Edit ${initial.name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>Save exercise</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Exercise name" className="col-span-2">
          <Input value={ex.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Barbell Bench Press" autoFocus />
        </Field>
        <Field label="Tracking">
          <Select value={ex.trackingType} onChange={(e) => set('trackingType', e.target.value as TrackingType)}>
            <option value="reps">Repetitions</option>
            <option value="duration">Duration (seconds)</option>
          </Select>
        </Field>
        <Field label="Target sets">
          <NumberInput decimals={false} value={ex.sets} onChange={(v) => set('sets', v ?? 0)} />
        </Field>
        <Field label={duration ? 'Min seconds' : 'Min reps'}>
          <NumberInput decimals={false} value={ex.repMin} onChange={(v) => set('repMin', v ?? 0)} />
        </Field>
        <Field label={duration ? 'Max seconds' : 'Max reps'}>
          <NumberInput decimals={false} value={ex.repMax} onChange={(v) => set('repMax', v ?? 0)} />
        </Field>
        <Field label="Load type" className="col-span-2" hint={ex.loadType === 'barbell' ? 'Barbell weights are always the total, including the bar.' : ex.loadType === 'per-hand' ? 'Dumbbell / cable weights are recorded per hand.' : undefined}>
          <Select value={ex.loadType} onChange={(e) => set('loadType', e.target.value as LoadType)}>
            {(Object.keys(LOAD_LABEL) as LoadType[]).map((k) => (
              <option key={k} value={k}>
                {{ barbell: 'Barbell', 'per-hand': 'Dumbbell / cable (per hand)', stack: 'Machine / cable stack', bodyweight: 'Bodyweight (+ added load)', other: 'Other (total load)' }[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={`Starting weight (${unit})`} hint="Leave empty to set at the gym.">
          <NumberInput value={w(ex.startingWeight)} onChange={(v) => set('startingWeight', kg(v))} placeholder="—" />
        </Field>
        <Field label={`Working weight (${unit})`} hint="Pre-filled when you start a workout.">
          <NumberInput value={w(ex.workingWeight)} onChange={(v) => set('workingWeight', kg(v))} placeholder="—" />
        </Field>
        <Field label="Category">
          <Select value={ex.category} onChange={(e) => set('category', e.target.value as ExerciseCategory)}>
            <option value="upper-compound">Upper-body compound</option>
            <option value="lower-compound">Lower-body compound</option>
            <option value="isolation">Isolation</option>
          </Select>
        </Field>
        <Field label="Primary muscle">
          <Select value={ex.muscleGroup} onChange={(e) => set('muscleGroup', e.target.value as MuscleGroup)}>
            {(Object.keys(MUSCLE_LABEL) as MuscleGroup[]).map((m) => (
              <option key={m} value={m}>{MUSCLE_LABEL[m]}</option>
            ))}
          </Select>
        </Field>
        <Field label={`Weight increment (${unit})`} hint="Empty = use category default from Settings.">
          <NumberInput value={w(ex.increment ?? null)} onChange={(v) => set('increment', kg(v))} placeholder="Default" />
        </Field>
        <label className="flex items-center gap-3 self-end rounded-xl border border-line bg-surface-2 px-3 py-3 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={ex.unilateral} onChange={(e) => set('unilateral', e.target.checked)} />
          Unilateral (reps per side)
        </label>
        <Field label="Notes" className="col-span-2">
          <TextArea value={ex.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Setup, cues, alternatives…" />
        </Field>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Modal>
  )
}
