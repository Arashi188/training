import { useEffect, useRef, useState } from 'react'
import { X, CheckCircle2, AlertCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLmsStore } from '../../store/useLmsStore'
import { formatNGN } from '../../lib/format'
import { computeDiscount } from '../../store/useLmsStore'
import { processPayment } from '../../lib/checkout'
import { useAuth } from '../../lib/auth/useAuth'
import { useCourseCatalog } from '../../lib/courses/useCourseCatalog'
import { supabaseConfigured } from '../../lib/supabase/client'
import { checkoutDemo } from '../../lib/api/portal'

export function CheckoutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth()
  // location available if needed for return flows
  const cart = useLmsStore(s => s.cart)
  const coupon = useLmsStore(s => s.coupon)
  const addPurchase = useLmsStore(s => s.addPurchase)
  const refreshEntitlements = useLmsStore(s => s.refreshEntitlements)
  const clearCart = useLmsStore(s => s.clearCart)
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [method,setMethod]=useState<'Card'|'Bank transfer'|'USSD'>('Card')
  const [status,setStatus]=useState<'idle'|'processing'|'success'|'error'>('idle')
  const [error,setError]=useState('')
  const [orderId,setOrderId]=useState('')
  const ref=useRef<HTMLDivElement>(null)
  const { courses, isError, error: courseError, refetch, fallbackAllowed } = useCourseCatalog()
  const coursesLoadError = !!isError && !fallbackAllowed
  const items = cart.map(c => courses.find(x => x.id === c.courseId)).filter(Boolean) as any[]
  const subtotal = items.reduce((s,c)=>s+c.priceNGN,0)
  const { discount } = computeDiscount(subtotal, coupon)
  const total = Math.max(0, subtotal - discount)
  useEffect(()=>{ if(user){ setName(user.name); setEmail(user.email) } },[user, open])
  useEffect(()=>{
    if(!open) return
    setStatus('idle'); setError('')
    const prev=document.activeElement as HTMLElement|null; document.body.style.overflow='hidden'; ref.current?.focus()
    const onKey=(e:KeyboardEvent)=>{ if(e.key==='Escape') onClose(); if(e.key==='Tab'&&ref.current){ const f=ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'); if(!f.length) return; const first=f[0],last=f[f.length-1]; if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()} else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()} } }
    document.addEventListener('keydown',onKey); return ()=>{document.body.style.overflow='';document.removeEventListener('keydown',onKey);prev?.focus()}
  },[open,onClose])
  if(!open) return null
  const emailOk=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const canPay = name.trim().length>1 && emailOk && items.length>0
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); if(!canPay||status==='processing') return
    setStatus('processing'); setError('')
    try {
      if (supabaseConfigured) {
        // Canonical server-backed demo checkout: prices/totals/coupon validated in DB.
        const result = await checkoutDemo(items.map(c => ({ courseId: c.id })), coupon?.code || null)
        await refreshEntitlements()
        clearCart()
        const order = {
          id: String(result.reference || result.orderId || `DEMO-${Date.now()}`),
          date: new Date().toISOString(),
          items: (result.items || items.map(c=>({courseId:c.id,title:c.title,priceNGN:c.priceNGN}))).map((i: any) => ({ courseId: i.courseId || i.course_id, title: i.title, priceNGN: Number(i.priceNGN ?? i.price_ngn ?? 0) })),
          subtotal: Number(result.subtotal ?? subtotal),
          discount: Number(result.discount ?? discount),
          total: Number(result.total ?? total),
          couponCode: coupon?.code,
          customer: { name, email },
          method,
          payment_status: 'demo' as const,
        }
        // Keep local display cache; server is canonical.
        addPurchase((result.grantedCourseIds || items.map(c=>c.id)) as string[], order as any)
        setOrderId(order.id); setStatus('success')
        return
      }

      const result = total===0 ? {ok:true as const, reference:`FREE-${Date.now().toString(36).toUpperCase()}`} : await processPayment({name,email,method,amount:total})
      if(!result.ok){ setStatus('error'); setError(result.error); return }
      const order={ id: result.reference, date: new Date().toISOString(), items: items.map(c=>({courseId:c.id,title:c.title,priceNGN:c.priceNGN})), subtotal, discount, total, couponCode: coupon?.code, customer:{name,email}, method }
      addPurchase(items.map(c=>c.id), order)
      setOrderId(order.id); setStatus('success')
    } catch (err: any) {
      setStatus('error')
      setError(err?.message || 'Checkout could not be completed. Please try again.')
    }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Checkout" className="relative w-full max-w-lg bg-[var(--surface)] rounded-xl border border-[var(--border)] shadow-xl p-5 outline-none max-h-[90vh] overflow-auto">
        <div className="flex items-center justify-between mb-2"><h2 className="text-lg font-semibold">Checkout</h2><button onClick={onClose} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close"><X size={20}/></button></div>
        <p className="text-sm text-[var(--muted)] mb-4">Demo checkout — no real charge.</p>
        {coursesLoadError ? (
          <div className="py-2 space-y-3">
            <div className="border border-rose-200 bg-rose-50 rounded-xl p-4">
              <p className="text-[var(--ink)] font-medium mb-1">Unable to load course details right now.</p>
              <p className="text-sm text-[var(--muted)] mb-3">{String((courseError as any)?.message || 'Please check your connection and try again.')}</p>
              <button type="button" onClick={() => refetch?.()} className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm hover:bg-[var(--surface-2)]">Retry</button>
            </div>
          </div>
        ) : !user ? (
          <div className="py-2 space-y-3"><p className="text-[var(--muted)]">Please sign in or create an account to complete checkout. Your cart will be saved and merged into your account.</p><div className="flex gap-2"><Link to={`/login?next=${encodeURIComponent('/courses?checkout=1')}`} onClick={onClose} className="h-10 px-4 inline-flex items-center rounded-lg bg-[var(--accent)] text-white">Sign in</Link><Link to={`/signup?next=${encodeURIComponent('/courses?checkout=1')}`} onClick={onClose} className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)]">Sign up</Link></div></div>
        ) : status==='success' ? (
          <div className="text-center py-4 space-y-3">
            <CheckCircle2 className="mx-auto text-emerald-600" size={40} />
            <h3 className="text-xl font-semibold">Courses unlocked</h3>
            <p className="text-[var(--muted)] text-sm">Order {orderId} confirmed. You can start learning now.</p>
            <div className="flex flex-col gap-2 pt-2">
              {items.map(c=> <Link key={c.id} to={`/courses/${c.slug}`} onClick={onClose} className="h-10 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Start: {c.title}</Link>)}
              <button onClick={onClose} className="h-10 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)]">Close</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-3 text-sm space-y-1">
              {items.map(c=> <div key={c.id} className="flex justify-between"><span className="text-[var(--muted)]">{c.title}</span><span>{c.priceNGN===0?'Free':formatNGN(c.priceNGN)}</span></div>)}
              <div className="border-t border-[var(--border)] pt-1 mt-1 flex justify-between"><span>Subtotal</span><span>{formatNGN(subtotal)}</span></div>
              {discount>0 && <div className="flex justify-between text-emerald-700"><span>Discount {coupon?.code?`(${coupon.code})`:''}</span><span>-{formatNGN(discount)}</span></div>}
              <div className="flex justify-between font-semibold"><span>Total</span><span>{formatNGN(total)}</span></div>
            </div>
            <div><label className="block text-sm font-medium mb-1">Full name</label><input value={name} onChange={e=>setName(e.target.value)} required readOnly={!!user} className="w-full h-10 border border-[var(--border)] rounded-lg px-3 bg-[var(--surface-2)]" /></div>
            <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required readOnly={!!user} className="w-full h-10 border border-[var(--border)] rounded-lg px-3 bg-[var(--surface-2)]" />
              {email && !emailOk && <p className="text-xs text-rose-700 mt-1">Enter a valid email address.</p>}</div>
            {total>0 && <div><label className="block text-sm font-medium mb-1">Payment method</label><div className="grid grid-cols-3 gap-2">{(['Card','Bank transfer','USSD'] as const).map(m=> <button type="button" key={m} onClick={()=>setMethod(m)} className={`h-10 rounded-lg border text-sm ${method===m?'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--accent-text)]':'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>{m}</button>)}</div>
              <p className="text-xs text-slate-500 mt-1">No payment is processed online — the Finance office confirms {method} payments manually.</p></div>}
            {total===0 && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2">Total is ₦0 — no payment required.</p>}
            {status==='error' && <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2"><AlertCircle size={16} className="mt-0.5"/><span>{error}</span></div>}
            <button disabled={!canPay||status==='processing'} className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-medium disabled:opacity-50">{status==='processing'?'Processing…': total===0?'Unlock courses':'Pay and unlock'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
