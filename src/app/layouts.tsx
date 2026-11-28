import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, Compass, GraduationCap, Menu, ShoppingCart, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLmsStore } from '../store/useLmsStore'
import { useAuth } from '../lib/auth/useAuth'
import { CartDrawer } from '../features/cart/CartDrawer'
import { CheckoutModal } from '../features/cart/CheckoutModal'
import { Toasts } from '../components/ui/Toasts'
import { brand } from '../config/brand'
import { Logo } from '../components/ui/Logo'
import { submitMessage } from '../lib/api/content'
import { StagingBanner } from '../components/ui/StagingBanner'
import { HeaderSearch } from '../features/catalog/HeaderSearch'

const demoMode = String(import.meta.env.VITE_DEMO_MODE ?? '').toLowerCase() === 'true'

const TRADITIONS = [
  ['Christianity', '/courses?cat=Christianity'],
  ['Islam', '/courses?cat=Islam'],
  ['Judaism', '/courses?cat=Judaism'],
  ['Hinduism', '/courses?cat=Hinduism'],
  ['Buddhism', '/courses?cat=Buddhism'],
  ['Sikhism', '/courses?cat=Sikhism'],
  ['African Traditional Religions', '/courses?cat=African%20Traditional%20Religions'],
  ['Indigenous Traditions', '/courses?cat=Indigenous%20Traditions'],
  ['Comparative Interfaith Ethics', '/courses?cat=Comparative%20Interfaith%20Ethics'],
] as const

const PATHWAYS = [
  ['World Religions Foundations', '/study-pathways'],
  ['Eastern Traditions', '/study-pathways'],
  ['Indigenous & African Traditions', '/study-pathways'],
  ['Comparative Interfaith Ethics', '/study-pathways'],
] as const

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])
}

export function MarketingLayout() {
  const cartCount = useLmsStore(s => s.cart.length)
  const reset = useLmsStore(s => s.resetDemo)
  const { user } = useAuth()
  const signOut = useLmsStore(s => s.signOut)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [cookie, setCookie] = useState(() => localStorage.getItem('cct:cookie') !== '1')
  const nav = useNavigate()
  const loc = useLocation()
  const [params, setParams] = useSearchParams()
  const showCart = cartCount > 0 || loc.pathname.startsWith('/courses')

  useEffect(() => { if (params.get('checkout') === '1' && user) { setCheckoutOpen(true); params.delete('checkout'); setParams(params, { replace: true }) } }, [params, user, setParams])

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <StagingBanner />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded focus:border focus:bg-[var(--surface)] focus:px-3">Skip to content</a>
      <header className="sticky top-0 z-30 overflow-x-clip border-b border-[var(--border)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0" aria-label={`${brand.shortName} home`}><Logo /></Link>
          <div className="hidden md:block"><ExploreMenu /></div>
          <div className="min-w-0 flex-1"><HeaderSearch /></div>
          <nav className="hidden shrink-0 items-center gap-1 lg:flex" aria-label="Main navigation">
            <NavLink to="/verify" className={({ isActive }) => navCls(isActive)}>Verify certificate</NavLink>
            {user ? (
              <Link to="/portal" className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]" data-testid="header-account">My learning</Link>
            ) : (
              <>
                <Link to="/login" className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]" data-testid="header-signin">Log in</Link>
                <Link to="/signup" className="inline-flex h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-contrast)] hover:brightness-110">Sign up free</Link>
              </>
            )}
          </nav>
          {showCart && (
            <button onClick={() => setCartOpen(true)} className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Open cart">
              <ShoppingCart size={20} />
              {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ink)] px-1 text-xs text-white">{cartCount}</span>}
            </button>
          )}
          <button className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--surface-2)] lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><Menu size={20} /></button>
        </div>
      </header>
      {mobile && <MobileMenu onClose={() => setMobile(false)} user={user} signOut={async () => { await signOut(); setMobile(false); nav('/') }} />}
      <main id="main" className="flex-1 pb-16 lg:pb-0"><Outlet context={{ openCart: () => setCartOpen(true), openCheckout: () => setCheckoutOpen(true) }} /></main>
      <Footer reset={reset} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); if (!user) { nav('/login?next=/courses?checkout=1'); return } setCheckoutOpen(true) }} />
      <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
      <Toasts />
      {cookie && (
        <div className="fixed bottom-4 left-4 right-4 z-40 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm shadow-sm lg:left-auto lg:max-w-md">
          <p className="mb-2 text-[var(--muted)]">We use essential storage to keep you signed in and save your progress.</p>
          <div className="flex gap-2">
            <button onClick={() => { localStorage.setItem('cct:cookie', '1'); setCookie(false) }} className="inline-flex min-h-11 items-center rounded-lg bg-[var(--ink)] px-4 text-white">Accept</button>
            <button onClick={() => setCookie(false)} className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4">Dismiss</button>
          </div>
        </div>
      )}
    </div>
  )
}

function navCls(active: boolean) {
  return `inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium ${active ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'}`
}

function ExploreMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(v => !v)} aria-expanded={open} aria-haspopup="true" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]">
        Explore courses <ChevronDown size={15} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
      </button>
      {open && (
        <div className="absolute left-0 top-12 z-50 w-[min(40rem,calc(100vw-2rem))] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-lg">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]"><Compass size={14} /> By religious tradition</p>
              {TRADITIONS.map(([label, to]) => <Link key={label} to={to} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2 text-sm text-[var(--ink)] hover:bg-[var(--surface-2)]">{label}</Link>)}
            </div>
            <div>
              <p className="mb-1 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]"><GraduationCap size={14} /> By study pathway</p>
              {PATHWAYS.map(([label, to]) => <Link key={label} to={to} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2 text-sm text-[var(--ink)] hover:bg-[var(--surface-2)]">{label}</Link>)}
              <Link to="/courses?credential=Diploma" onClick={() => setOpen(false)} className="mt-1 block rounded-lg bg-[var(--surface-2)] px-2 py-2 text-sm font-medium text-[var(--ink)]">All diploma courses</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MobileMenu({ onClose, user, signOut }: { onClose: () => void; user: any; signOut: () => Promise<void> }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-slate-950/40" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-sm overflow-auto bg-[var(--surface)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <Logo compact />
          <button onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close menu"><X /></button>
        </div>
        <nav className="flex flex-col gap-1 text-sm" aria-label="Mobile navigation">
          <Link to="/" onClick={onClose} className="rounded-lg px-3 py-3 font-medium hover:bg-[var(--surface-2)]">Home</Link>
          <div className="overflow-hidden rounded-lg border border-[var(--border)]">
            <button onClick={() => setOpen(open === 'traditions' ? null : 'traditions')} className="flex w-full items-center justify-between px-3 py-3 text-left font-medium">
              Explore by tradition <ChevronDown size={16} className={open === 'traditions' ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
            {open === 'traditions' && <div className="px-2 pb-2">{TRADITIONS.map(([label, to]) => <Link key={label} to={to} onClick={onClose} className="block rounded-lg px-3 py-2 text-[var(--muted)] hover:bg-[var(--surface-2)]">{label}</Link>)}</div>}
          </div>
          <Link to="/study-pathways" onClick={onClose} className="rounded-lg px-3 py-3 font-medium hover:bg-[var(--surface-2)]">Study pathways</Link>
          <Link to="/courses?credential=Diploma" onClick={onClose} className="rounded-lg px-3 py-3 font-medium hover:bg-[var(--surface-2)]">Diploma courses</Link>
          <Link to="/verify" onClick={onClose} className="rounded-lg px-3 py-3 font-medium hover:bg-[var(--surface-2)]">Verify a certificate</Link>
          {user ? (
            <>
              <Link to="/portal" onClick={onClose} className="rounded-lg px-3 py-3 font-medium hover:bg-[var(--surface-2)]">My learning</Link>
              <button onClick={signOut} className="rounded-lg px-3 py-3 text-left text-rose-700 hover:bg-[var(--surface-2)]">Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={onClose} className="rounded-lg px-3 py-3 font-medium hover:bg-[var(--surface-2)]">Log in</Link>
              <Link to="/signup" onClick={onClose} className="mt-2 rounded-lg bg-[var(--accent)] px-3 py-3 text-center font-semibold text-[var(--accent-contrast)]">Sign up free</Link>
            </>
          )}
        </nav>
      </div>
    </div>
  )
}

function Footer({ reset }: { reset: () => void }) {
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  return (
    <footer id="site-footer" className="mt-16 bg-[var(--ink)] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-4"><Logo compact light /></div>
            <p className="mb-3 text-slate-300">Free interfaith and world religions courses with verifiable certificates and diplomas.</p>
            <p className="text-xs text-slate-400">Learn at your pace. No video, low data, private notes.</p>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-white">Explore</h3>
            <ul className="space-y-2 text-slate-300">
              <li><Link to="/courses" className="hover:text-white">All courses</Link></li>
              <li><Link to="/courses?credential=Certificate" className="hover:text-white">Certificate courses</Link></li>
              <li><Link to="/courses?credential=Diploma" className="hover:text-white">Diploma courses</Link></li>
              <li><Link to="/study-pathways" className="hover:text-white">Study pathways</Link></li>
              <li><Link to="/courses?cat=Comparative%20Interfaith%20Ethics" className="hover:text-white">Interfaith ethics</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-white">Learning</h3>
            <ul className="space-y-2 text-slate-300">
              <li><Link to="/portal" className="hover:text-white">Learner hub</Link></li>
              <li><Link to="/courses" className="hover:text-white">Start a course</Link></li>
              <li><Link to="/verify" className="hover:text-white">Verify a credential</Link></li>
              <li><Link to="/account" className="hover:text-white">Account settings</Link></li>
              <li><Link to="/faq" className="hover:text-white">Help &amp; FAQ</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-white">Course updates</h3>
            <p className="mb-2 text-slate-300">Get new course and pathway announcements.</p>
            <form onSubmit={(e) => { e.preventDefault(); setSubscribed(true); submitMessage({ type: 'newsletter', email }).catch(() => undefined) }} className="flex gap-2">
              <label className="sr-only" htmlFor="footer-newsletter">Email address</label>
              <input id="footer-newsletter" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" className="h-11 min-w-0 flex-1 rounded-lg bg-[var(--surface)] px-3 text-[var(--ink)]" />
              <button className="h-11 rounded-lg bg-[var(--accent)] px-4 font-medium text-[var(--ink)]">Join</button>
            </form>
            {subscribed && <p className="mt-2 text-xs text-[#f3d27a]">Thanks for subscribing.</p>}
            {demoMode && <p className="mt-2 text-[11px] text-slate-400">Demo mode: sample data is stored in this browser.</p>}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-4 text-xs text-slate-300 sm:text-sm sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {brand.name}. <Link to="/terms" className="inline-flex min-h-11 items-center px-1 -mx-1 underline hover:text-white">Terms</Link> · <Link to="/privacy" className="inline-flex min-h-11 items-center px-1 -mx-1 underline hover:text-white">Privacy</Link></p>
            {demoMode && <p><button onClick={reset} className="underline hover:text-white">Reset demo data</button></p>}
          </div>
        </div>
      </div>
    </footer>
  )
}

export function AuthLayout() {
  return (
    <>
      <StagingBanner />
      <div className="grid min-h-screen bg-[var(--bg)] lg:grid-cols-2">
        <div className="flex flex-col justify-center px-4 py-10 sm:px-8">
          <div className="mx-auto w-full max-w-md">
            <Link to="/" className="mb-8 inline-flex items-center gap-2"><Logo /></Link>
            <Outlet />
          </div>
        </div>
        <div className="relative hidden items-center justify-center overflow-hidden bg-[#102a43] p-10 text-white lg:flex">
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px,#fff 1px,transparent 0)', backgroundSize: '26px 26px' }} />
          <div className="relative max-w-md">
            <p className="mb-2 font-semibold text-[var(--accent)]">Learn · Complete · Certify</p>
            <h2 className="font-display mb-3 text-3xl font-semibold">Interfaith study that fits your life.</h2>
            <p className="text-slate-200">Short courses, verifiable credentials, and a focused reading-first learner hub.</p>
          </div>
        </div>
      </div>
      <Toasts />
    </>
  )
}

export function AppLayout() {
  useNoIndex()
  const cartCount = useLmsStore(s => s.cart.length)
  const { user } = useAuth()
  const signOut = useLmsStore(s => s.signOut)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  useEffect(() => { if (params.get('checkout') === '1' && user) { setCheckoutOpen(true); params.delete('checkout'); setParams(params, { replace: true }) } }, [params, user, setParams])
  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <StagingBanner />
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/portal" className="flex shrink-0 items-center gap-2"><Logo compact /><span className="ml-1 text-sm text-[var(--muted)]">Learner hub</span></Link>
          <nav className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Learner navigation" data-testid="portal-nav">
            <NavLink to="/portal" end className={({ isActive }) => navCls(isActive)} data-testid="nav-portal-overview">My hub</NavLink>
            <NavLink to="/my-courses" className={({ isActive }) => navCls(isActive)} data-testid="nav-my-courses">My courses</NavLink>
            <NavLink to="/courses" className={({ isActive }) => navCls(isActive)} data-testid="nav-courses">Explore</NavLink>
            <NavLink to="/orders" className={({ isActive }) => navCls(isActive)}>Orders</NavLink>
            <NavLink to="/account" className={({ isActive }) => navCls(isActive)}>Account</NavLink>
            <button onClick={() => setCartOpen(true)} className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" data-testid="portal-open-cart" aria-label="Open cart">
              <ShoppingCart size={20} />
              {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ink)] px-1 text-xs text-white">{cartCount}</span>}
            </button>
            {user && <button onClick={async () => { await signOut(); nav('/') }} className="px-2 text-[var(--muted)] hover:text-[var(--ink)]" data-testid="nav-signout">Sign out</button>}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8 lg:pb-8"><Outlet context={{ openCart: () => setCartOpen(true), openCheckout: () => setCheckoutOpen(true) }} /></main>
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true) }} />
      <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
      <Toasts />
    </div>
  )
}

export function ReaderLayout() {
  return <div><StagingBanner /><Outlet /></div>
}
