import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, Info, Trophy, X } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './ui'
import { cn } from '../../utils/cn'

type ToastTone = 'success' | 'error' | 'info' | 'pr'
interface Toast {
  id: number
  message: string
  tone: ToastTone
}

interface ConfirmOptions {
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
}

interface FeedbackCtx {
  toast: (message: string, tone?: ToastTone) => void
  confirm: (opts: ConfirmOptions) => Promise<boolean>
}

const Ctx = createContext<FeedbackCtx | null>(null)

const icons = {
  success: <CheckCircle2 size={18} className="text-accent" />,
  error: <AlertTriangle size={18} className="text-danger" />,
  info: <Info size={18} className="text-info" />,
  pr: <Trophy size={18} className="text-warn" />,
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const toast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = nextId.current++
      setToasts((t) => [...t.slice(-3), { id, message, tone }])
      window.setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 3200)
    },
    [dismiss],
  )

  const confirm = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...opts, resolve })), [])

  const close = (v: boolean) => {
    pending?.resolve(v)
    setPending(null)
  }

  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:top-auto lg:items-end">
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className={cn(
                'animate-toast pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border bg-surface px-4 py-3 text-sm shadow-xl',
                t.tone === 'pr' ? 'border-warn/40' : 'border-line',
              )}
            >
              {icons[t.tone]}
              <span className="flex-1">{t.message}</span>
              <button onClick={() => dismiss(t.id)} className="text-faint hover:text-fg" aria-label="Dismiss">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
      <Modal
        open={pending !== null}
        onClose={() => close(false)}
        title={pending?.title ?? ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button variant={pending?.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
              {pending?.confirmLabel ?? 'Confirm'}
            </Button>
          </>
        }
      >
        <div className="text-sm text-muted">{pending?.message}</div>
      </Modal>
    </Ctx.Provider>
  )
}

export function useFeedback(): FeedbackCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useFeedback must be used inside FeedbackProvider')
  return c
}
