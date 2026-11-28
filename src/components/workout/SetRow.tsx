import { Check, Trash2, Trophy } from 'lucide-react'
import type { ExerciseLog, WeightUnit, WorkoutSet } from '../../types'
import { NumberInput } from '../common/ui'
import { fromDisplay, toDisplay } from '../../utils/units'
import { cn } from '../../utils/cn'

export function SetRow({
  index,
  set,
  log,
  unit,
  placeholderValue,
  isPR,
  onChange,
  onToggleComplete,
  onRemove,
}: {
  index: number
  set: WorkoutSet
  log: ExerciseLog
  unit: WeightUnit
  placeholderValue: number | null
  isPR: boolean
  onChange: (patch: Partial<WorkoutSet>) => void
  onToggleComplete: () => void
  onRemove: () => void
}) {
  const duration = log.trackingType === 'duration'
  const done = set.completed
  const inputCls = cn('h-12 text-center text-lg font-semibold', done && 'border-accent/30 bg-accent-soft')
  return (
    <div className={cn('grid grid-cols-[2.25rem_1fr_1fr_3.75rem_3rem_1.75rem] items-center gap-1.5 rounded-xl p-1 transition sm:gap-2', done && 'bg-accent-soft/40')}>
      <button
        onClick={() => onChange({ isWarmup: !set.isWarmup })}
        title={set.isWarmup ? 'Warm-up set (tap to make working set)' : 'Working set (tap to mark as warm-up)'}
        className={cn(
          'relative flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold transition',
          set.isWarmup ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-muted hover:text-fg',
        )}
      >
        {set.isWarmup ? 'W' : index}
        {isPR && <Trophy size={12} className="absolute -right-1 -top-1 text-warn" />}
      </button>
      <NumberInput
        aria-label={`Set ${index} weight (${unit})`}
        className={inputCls}
        value={set.weight === null ? null : toDisplay(set.weight, unit)}
        onChange={(v) => onChange({ weight: v === null ? null : fromDisplay(v, unit) })}
        placeholder={unit}
      />
      <NumberInput
        aria-label={`Set ${index} ${duration ? 'seconds' : 'reps'}`}
        decimals={false}
        className={inputCls}
        value={duration ? set.duration : set.reps}
        onChange={(v) => onChange(duration ? { duration: v } : { reps: v })}
        placeholder={placeholderValue !== null ? String(placeholderValue) : duration ? 'sec' : 'reps'}
      />
      <select
        aria-label={`Set ${index} RIR`}
        value={set.rir ?? ''}
        onChange={(e) => onChange({ rir: e.target.value === '' ? null : Number(e.target.value) })}
        className={cn(
          'h-12 w-full appearance-none rounded-xl border border-line bg-surface-2 text-center text-sm font-medium text-fg outline-none focus:border-accent',
          set.rir === null && 'text-faint',
        )}
      >
        <option value="">RIR</option>
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n === 5 ? '5+' : n}
          </option>
        ))}
      </select>
      <button
        onClick={onToggleComplete}
        aria-label={done ? `Mark set ${index} incomplete` : `Complete set ${index}`}
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-xl border transition active:scale-95',
          done ? 'border-accent bg-accent text-accent-fg' : 'border-line bg-surface-2 text-faint hover:border-accent hover:text-accent',
        )}
      >
        <Check size={22} strokeWidth={3} />
      </button>
      <button onClick={onRemove} aria-label={`Remove set ${index}`} className="flex h-9 items-center justify-center text-faint transition hover:text-danger">
        <Trash2 size={15} />
      </button>
    </div>
  )
}
