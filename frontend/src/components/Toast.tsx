import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, XCircle, Info, X } from 'lucide-react'
import clsx from 'clsx'

type ToastKind = 'success' | 'error' | 'info'
type ToastItem = { id: number; kind: ToastKind; msg: string }
type Ctx = { push: (msg: string, kind?: ToastKind) => void }

const ToastCtx = createContext<Ctx | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const push = useCallback((msg: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random()
    setItems((s) => [...s, { id, kind, msg }])
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4200)
  }, [])
  const value = useMemo(() => ({ push }), [push])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[90vw] flex-col gap-2">
        {items.map((t) => (
          <ToastView key={t.id} item={t} onClose={() => setItems((s) => s.filter((x) => x.id !== t.id))} />
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

function ToastView({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    requestAnimationFrame(() => setOpen(true))
  }, [])
  const Icon = item.kind === 'success' ? CheckCircle2 : item.kind === 'error' ? XCircle : Info
  return (
    <div
      className={clsx(
        'pointer-events-auto card flex items-start gap-3 p-3 transition',
        open ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <Icon
        className={clsx(
          'h-5 w-5 shrink-0',
          item.kind === 'success' && 'text-emerald-400',
          item.kind === 'error' && 'text-rose-400',
          item.kind === 'info' && 'text-brand-400',
        )}
      />
      <div className="flex-1 text-sm leading-relaxed text-slate-200">{item.msg}</div>
      <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-slate-200">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

export function useToast() {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('useToast outside provider')
  return ctx
}
