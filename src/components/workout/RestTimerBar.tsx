import { useEffect, useRef } from 'react'
import { Minus, Plus, Timer, X } from 'lucide-react'
import { useNow } from '../../hooks/useNow'
import { formatDuration } from '../../utils/date'
import { cn } from '../../utils/cn'

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AC()
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.15, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.2)
    })
    setTimeout(() => ctx.close(), 1000)
  } catch {
    /* audio not available */
  }
  navigator.vibrate?.([200, 100, 200])
}

export function RestTimerBar({
  rest,
  onAdjust,
  onStop,
}: {
  rest: { endsAt: number; total: number }
  onAdjust: (deltaSec: number) => void
  onStop: () => void
}) {
  const now = useNow(250)
  const remaining = Math.ceil((rest.endsAt - now) / 1000)
  const finished = remaining <= 0
  const fired = useRef<number | null>(null)

  useEffect(() => {
    if (finished && fired.current !== rest.endsAt) {
      fired.current = rest.endsAt
      // Only alert if it finished recently (not when reopening the page much later).
      if (now - rest.endsAt < 3000) beep()
    }
  }, [finished, rest.endsAt, now])

  useEffect(() => {
    if (!finished) return
    const id = setTimeout(onStop, Math.max(0, 8000 - (Date.now() - rest.endsAt)))
    return () => clearTimeout(id)
  }, [finished, onStop, rest.endsAt])

  const pct = finished ? 100 : Math.min(100, ((rest.total - remaining) / rest.total) * 100)
  return (
    <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md lg:bottom-6 lg:left-auto lg:right-8">
      <div className={cn('animate-sheet overflow-hidden rounded-2xl border bg-surface shadow-2xl', finished ? 'border-accent' : 'border-line')}>
        <div className="flex items-center gap-3 px-4 py-3">
          <Timer size={20} className={finished ? 'text-accent' : 'text-muted'} />
          <div className="flex-1">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted">{finished ? 'Rest complete' : 'Rest'}</div>
            <div className={cn('text-2xl font-bold tabular', finished && 'text-accent')}>{finished ? 'Go!' : formatDuration(remaining)}</div>
          </div>
          {!finished && (
            <>
              <button onClick={() => onAdjust(-15)} className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-muted hover:text-fg" aria-label="Subtract 15 seconds">
                <Minus size={16} />
              </button>
              <button onClick={() => onAdjust(15)} className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-muted hover:text-fg" aria-label="Add 15 seconds">
                <Plus size={16} />
              </button>
            </>
          )}
          <button onClick={onStop} className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-muted hover:text-fg" aria-label="Skip rest">
            <X size={16} />
          </button>
        </div>
        <div className="h-1 bg-surface-2">
          <div className="h-full bg-accent transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  )
}
