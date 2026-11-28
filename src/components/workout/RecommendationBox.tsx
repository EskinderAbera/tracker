import { ArrowDownRight, ArrowUpRight, Check, Minus, Sparkles, TrendingUp, X } from 'lucide-react'
import type { WeightUnit } from '../../types'
import { RECOMMENDATION_TONE, type Recommendation } from '../../services/progressiveOverload/engine'
import { formatWeight } from '../../utils/units'
import { cn } from '../../utils/cn'
import { Button } from '../common/ui'

const toneStyles = {
  up: 'border-accent/30 bg-accent-soft text-accent',
  good: 'border-accent/30 bg-accent-soft text-accent',
  neutral: 'border-info/25 bg-info-soft text-info',
  down: 'border-warn/30 bg-warn-soft text-warn',
  info: 'border-line bg-surface-2 text-muted',
}
const toneIcons = {
  up: ArrowUpRight,
  good: TrendingUp,
  neutral: Minus,
  down: ArrowDownRight,
  info: Sparkles,
}

export function RecommendationBox({
  rec,
  unit,
  workingWeight,
  onAccept,
  onReject,
  acceptLabel,
  compact,
}: {
  rec: Recommendation
  unit: WeightUnit
  workingWeight: number | null
  onAccept?: () => void
  onReject?: () => void
  acceptLabel?: string
  compact?: boolean
}) {
  const tone = RECOMMENDATION_TONE[rec.type]
  const Icon = toneIcons[tone]
  const canAccept = onAccept && rec.suggestedWeight !== null && rec.suggestedWeight !== workingWeight
  return (
    <div className={cn('rounded-xl border px-3.5 py-3', toneStyles[tone])}>
      <div className="flex items-start gap-2.5">
        <Icon size={18} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold">{rec.title}</span>
            {rec.suggestedWeight !== null && (
              <span className="text-xs font-medium opacity-90">
                Next: {formatWeight(rec.suggestedWeight, unit)} · target {rec.targetLabel}
              </span>
            )}
          </div>
          {!compact && <p className="mt-1 text-xs leading-relaxed text-fg/80">{rec.message}</p>}
          {(canAccept || onReject) && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {canAccept && (
                <Button size="sm" variant="primary" onClick={onAccept}>
                  <Check size={14} /> {acceptLabel ?? `Use ${formatWeight(rec.suggestedWeight, unit)}`}
                </Button>
              )}
              {onReject && (
                <Button size="sm" variant="ghost" onClick={onReject}>
                  <X size={14} /> {canAccept ? 'Keep current' : 'Dismiss'}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
