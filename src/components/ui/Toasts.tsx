import { useEffect } from 'react'
import { useLmsStore } from '../../store/useLmsStore'
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react'

export function Toasts() {
  const toasts = useLmsStore(s => s.toasts)
  const dismiss = useLmsStore(s => s.dismissToast)
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[min(92vw,360px)]" aria-live="polite">
      {toasts.map(t => <Toast key={t.id} id={t.id} message={t.message} type={t.type} onClose={()=>dismiss(t.id)} />)}
    </div>
  )
}
function Toast({ id, message, type='info', onClose }: { id: string; message: string; type?: 'success'|'error'|'info'; onClose: () => void }) {
  useEffect(() => { const tm = setTimeout(onClose, 3500); return () => clearTimeout(tm) }, [id, onClose])
  const Icon = type === 'success' ? CheckCircle2 : type === 'error' ? AlertCircle : Info
  const color = type === 'success' ? 'text-emerald-600' : type === 'error' ? 'text-rose-600' : 'text-sky-600'
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-sm p-3 flex items-start gap-2">
      <Icon size={18} className={color} />
      <p className="text-sm text-slate-800 flex-1">{message}</p>
      <button onClick={onClose} className="text-slate-400 hover:text-[var(--muted)]" aria-label="Dismiss"><X size={16}/></button>
    </div>
  )
}
