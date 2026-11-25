import { useEffect, useRef, useState } from 'react'
import { X, Trash2 } from 'lucide-react'
import { useLmsStore } from '../../store/useLmsStore'
import { formatNGN } from '../../lib/format'
import { validateCoupon } from '../../data/coupons'
import { computeDiscount } from '../../store/useLmsStore'
import { useCourseCatalog } from '../../lib/courses/useCourseCatalog'

export function CartDrawer({ open, onClose, onCheckout }: { open: boolean; onClose: () => void; onCheckout: () => void }) {
  const cart = useLmsStore(s => s.cart)
  const remove = useLmsStore(s => s.removeFromCart)
  const coupon = useLmsStore(s => s.coupon)
  const setCoupon = useLmsStore(s => s.setCoupon)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{type:'error'|'success'; text:string}|null>(null)
  const [applying, setApplying] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { courses, isError, error, refetch, fallbackAllowed } = useCourseCatalog()
  const coursesLoadError = !!isError && !fallbackAllowed
  const items = cart.map(c => courses.find(x => x.id === c.courseId)).filter(Boolean) as any[]
  const subtotal = items.reduce((s, c) => s + c.priceNGN, 0)
  const { discount } = computeDiscount(subtotal, coupon)
  const total = Math.max(0, subtotal - discount)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        if (!f.length) return
        const first = f[0], last = f[f.length-1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow=''; document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  const apply = async () => {
    setApplying(true); setMsg(null)
    await new Promise(r=>setTimeout(r,400))
    const res = validateCoupon(code, subtotal)
    if (!res.ok) { setMsg({type:'error', text: res.error}); setCoupon(null) }
    else { setCoupon(res.coupon); setMsg({type:'success', text:`Applied ${res.coupon.code}`}) }
    setApplying(false)
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Shopping cart" className="absolute right-0 top-0 h-full w-full sm:max-w-md bg-[var(--surface)] shadow-xl border-l border-[var(--border)] flex flex-col outline-none">
        <div className="p-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your cart</h2>
          <button onClick={onClose} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close cart"><X size={20}/></button>
        </div>
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {coursesLoadError ? (
            <div className="border border-rose-200 bg-rose-50 rounded-xl p-4">
              <p className="text-[var(--ink)] font-medium mb-1">Unable to load course details right now.</p>
              <p className="text-sm text-[var(--muted)] mb-3">{String((error as any)?.message || 'Please check your connection and try again.')}</p>
              <button type="button" onClick={() => refetch?.()} className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm hover:bg-[var(--surface-2)]">Retry</button>
            </div>
          ) : items.length === 0 ? <p className="text-[var(--muted)]">Your cart is empty.</p> : items.map(c => (
            <div key={c.id} className="flex gap-3 items-start border border-[var(--border)] rounded-xl p-3">
              <div className="flex-1">
                <p className="font-medium text-[var(--ink)]">{c.title}</p>
                <p className="text-sm text-[var(--muted)]">{c.priceNGN === 0 ? 'Free' : formatNGN(c.priceNGN)}</p>
              </div>
              <button onClick={()=>remove(c.id)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)] text-[var(--muted)]" aria-label={`Remove ${c.title}`}><Trash2 size={16}/></button>
            </div>
          ))}
          {!coursesLoadError && items.length > 0 && (
            <div className="border border-[var(--border)] rounded-xl p-3 space-y-2">
              <label className="text-sm font-medium text-[var(--muted)]">Coupon code</label>
              <div className="flex gap-2">
                <input value={code} onChange={e=>setCode(e.target.value)} className="flex-1 border border-[var(--border)] rounded-lg px-3 h-10" placeholder="Enter code" />
                <button onClick={apply} disabled={applying} className="px-3 h-10 rounded-lg bg-slate-900 text-white text-sm hover:bg-slate-800 disabled:opacity-50">{applying?'Applying…':'Apply'}</button>
              </div>
              {coupon && <div className="flex items-center justify-between text-sm text-emerald-700"><span>{coupon.code} applied</span><button className="underline" onClick={()=>{setCoupon(null); setMsg(null)}}>Remove</button></div>}
              {msg && <p className={`text-sm ${msg.type==='error'?'text-rose-700':'text-emerald-700'}`}>{msg.text}</p>}
            </div>
          )}
        </div>
        <div className="border-t border-[var(--border)] p-4 space-y-2">
          <div className="flex justify-between text-sm text-[var(--muted)]"><span>Subtotal</span><span>{formatNGN(subtotal)}</span></div>
          {discount > 0 && <div className="flex justify-between text-sm text-emerald-700"><span>Discount</span><span>-{formatNGN(discount)}</span></div>}
          <div className="flex justify-between font-semibold text-[var(--ink)]"><span>Total</span><span>{formatNGN(total)}</span></div>
          <button disabled={coursesLoadError || items.length===0} onClick={onCheckout} className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-medium disabled:opacity-50">Checkout</button>
        </div>
      </aside>
    </div>
  )
}
