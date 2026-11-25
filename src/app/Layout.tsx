import { Link, NavLink, Outlet } from 'react-router-dom'
import { ShoppingCart, GraduationCap } from 'lucide-react'
import { useState } from 'react'
import { useLmsStore } from '../store/useLmsStore'
import { CartDrawer } from '../features/cart/CartDrawer'
import { CheckoutModal } from '../features/cart/CheckoutModal'
import { Toasts } from '../components/ui/Toasts'

export function Layout() {
  const cartCount = useLmsStore(s => s.cart.length)
  const reset = useLmsStore(s => s.resetDemo)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-2)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/courses" className="flex items-center gap-2 font-semibold text-[var(--ink)]">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white"><GraduationCap size={18} /></span>
            <span>CCTSRC</span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2 text-sm">
            <NavLink to="/courses" className={({isActive})=>`px-3 py-2 rounded-lg ${isActive?'bg-[var(--surface-2)] text-[var(--ink)]':'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'}`}>Courses</NavLink>
            <NavLink to="/dashboard" className={({isActive})=>`px-3 py-2 rounded-lg ${isActive?'bg-[var(--surface-2)] text-[var(--ink)]':'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'}`}>Dashboard</NavLink>
            <button onClick={()=>setCartOpen(true)} className="relative ml-1 inline-flex items-center justify-center h-10 w-10 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)]" aria-label="Open cart">
              <ShoppingCart size={20} />
              {cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-[var(--accent)] text-white text-xs flex items-center justify-center">{cartCount}</span>}
            </button>
          </nav>
        </div>
      </header>
      <main className="flex-1"><Outlet context={{ openCart: () => setCartOpen(true), openCheckout: () => setCheckoutOpen(true) }} /></main>
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row gap-3 items-center justify-between text-sm text-[var(--muted)]">
          <p>CCTSRC — learning resources and short courses. Demo only, no real charges.</p>
          <button onClick={reset} className="text-rose-700 hover:text-rose-800 underline underline-offset-2">Reset demo data</button>
        </div>
      </footer>
      <CartDrawer open={cartOpen} onClose={()=>setCartOpen(false)} onCheckout={()=>{setCartOpen(false); setCheckoutOpen(true)}} />
      <CheckoutModal open={checkoutOpen} onClose={()=>setCheckoutOpen(false)} />
      <Toasts />
    </div>
  )
}
