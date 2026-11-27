import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ShoppingCart, Menu, X, ChevronDown, Mail, MapPin, Phone } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])
}
import { useLmsStore } from '../store/useLmsStore'
import { useAuth } from '../lib/auth/useAuth'
import { CartDrawer } from '../features/cart/CartDrawer'
import { CheckoutModal } from '../features/cart/CheckoutModal'
import { Toasts } from '../components/ui/Toasts'
import { brand, officialNotice, waLink } from '../config/brand'
import { WhatsAppButton } from '../components/ui/WhatsAppButton'
import { Logo } from '../components/ui/Logo'
import { fetchPublicSettings, settingsLocal } from '../lib/api/admin'
import { submitMessage } from '../lib/api/content'
import { StagingBanner } from '../components/ui/StagingBanner'
import { HeaderSearch } from '../features/catalog/HeaderSearch'
import { OurApproachModal } from '../components/ui/OurApproachModal'

const demoMode = String(import.meta.env.VITE_DEMO_MODE ?? '').toLowerCase() === 'true'

export function MarketingLayout() {
  const cartCount = useLmsStore(s => s.cart.length)
  const reset = useLmsStore(s => s.resetDemo)
  const { user } = useAuth()
  const signOut = useLmsStore(s => s.signOut)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [bar, setBar] = useState(() => localStorage.getItem('cct:bar') !== '1')
  const [cookie, setCookie] = useState(() => localStorage.getItem('cct:cookie') !== '1')
  const [barText, setBarText] = useState(() => settingsLocal().announcementBar)
  useEffect(() => { fetchPublicSettings().then(s => setBarText(s.announcementBar)).catch(() => {}) }, [])
  const nav = useNavigate()
  const loc = useLocation()
  const [params, setParams] = useSearchParams()
  const showCart = cartCount > 0 || loc.pathname.startsWith('/courses')

  useEffect(() => { const on = () => setScrolled(window.scrollY > 4); on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on) }, [])
  useEffect(() => { if (params.get('checkout') === '1' && user) { setCheckoutOpen(true); params.delete('checkout'); setParams(params, { replace: true }) } }, [params, user, setParams])

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <StagingBanner />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:inline-flex focus:items-center focus:min-h-11 bg-[var(--surface)] border px-3 py-2 rounded z-50">Skip to content</a>
      {bar && barText && (
        <div className="bg-[var(--ink)] text-white text-sm">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
            <p>{barText} <Link to="/admissions/apply" className="underline text-[#f3d27a]">Apply now →</Link></p>
            <button aria-label="Dismiss announcement" onClick={() => { localStorage.setItem('cct:bar', '1'); setBar(false) }} className="shrink-0"><X size={16} /></button>
          </div>
        </div>
      )}
      <div className="hidden md:block bg-[var(--surface-2)] border-b border-[var(--border)] text-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4 text-[var(--muted)]">
          <div className="flex items-center gap-4 whitespace-nowrap">
            <a href={`mailto:${brand.email}`} className="hover:text-[var(--ink)] inline-flex items-center gap-1.5"><Mail size={14} /> {brand.email}</a>
            <a href={waLink()} target="_blank" rel="noreferrer" className="hover:text-[var(--ink)] inline-flex items-center gap-1.5"><Phone size={14} /> WhatsApp</a>
          </div>
          <div className="flex items-center gap-4 whitespace-nowrap">
            <Link to={user ? '/portal' : '/login?next=/portal'} className="hover:text-[var(--ink)]">Student Portal</Link>
            <Link to="/contact" className="hover:text-[var(--ink)]">Contact</Link>
          </div>
        </div>
      </div>
      <header className={`sticky top-0 z-30 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80 overflow-x-clip ${scrolled ? 'border-b border-[var(--border)] shadow-sm' : ''}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0 min-w-0" aria-label={`${brand.shortName} home`}><Logo /></Link>
          <div className="flex items-center gap-2 shrink-0">
            <HeaderSearch />
            {user ? (
              <Link to="/portal" className="hidden xl:inline-flex h-10 px-3 items-center rounded-lg border border-[var(--border)] text-sm text-[var(--muted)] hover:bg-[var(--surface-2)] whitespace-nowrap" data-testid="header-account">{user.name.split(' ')[0]}</Link>
            ) : (
              <Link to="/login" className="hidden xl:inline-flex h-10 px-3 items-center rounded-lg border border-[var(--border)] text-sm text-[var(--muted)] hover:bg-[var(--surface-2)] whitespace-nowrap" data-testid="header-signin">Sign in</Link>
            )}
            {showCart && <button onClick={() => setCartOpen(true)} className="relative h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Open cart"><ShoppingCart size={20} />{cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-[var(--ink)] text-white text-xs flex items-center justify-center">{cartCount}</span>}</button>}
            <Link to="/admissions/apply" className="hidden lg:inline-flex h-10 px-4 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-semibold hover:brightness-110 whitespace-nowrap">Apply now</Link>
            <button className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" onClick={() => setMobile(true)} aria-label="Open menu"><Menu size={20} /></button>
          </div>
        </div>
        {/* Second tier (xl+): primary nav on its own row so it can never overflow the page */}
        <div className="hidden xl:block border-t border-[var(--border)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-12 flex items-center">
            <nav className="flex items-center gap-0.5 text-sm whitespace-nowrap 2xl:gap-1 2xl:text-[15px]">
              <MegaMenu label="About" items={[['/about','Who we are'],['/about/accreditation','Accreditation & affiliations'],['/about/leadership','Leadership'],['/about/governance','Governance'],['/handbook','Student handbook'],['/official-notice','Official notice'],['/about/doctorate-professorial-policy','Doctorate & professorial policy']]} />
              <MegaMenu label="Programmes" items={[['/programmes','All programmes'],['/programmes/certificate-diploma','Certificate & Diploma'],['/programmes/bachelor','Bachelor'],['/programmes/graduate','Graduate'],['/programmes/professional','Professional'],['/academics','Academics & policies'],['/departments','Departments']]} />
              <MegaMenu label="Admissions" items={[['/admissions','How to apply'],['/admissions/requirements','Entry requirements'],['/fees','Fees & scholarships'],['/admissions/status','Check status'],['/faq','FAQ']]} />
              <span className="hidden 2xl:inline-block"><MegaMenu label="Research & Ministry" items={[['/research','Research areas'],['/publications','Publications'],['/chaplain-corps','Chaplain Corps']]} /></span>
              <NavLink to="/courses" className={({isActive}) => navCls(isActive)}>Short Courses</NavLink>
              <NavLink to="/verify" className={({isActive}) => navCls(isActive)}>Verify Credential</NavLink>
              <OurApproachModal label="Our Approach" />
            </nav>
          </div>
        </div>
      </header>
      {mobile && <MobileMenu onClose={() => setMobile(false)} user={user} signOut={async () => { await signOut(); setMobile(false); nav('/') }} />}
      <main id="main" className="flex-1 pb-20 lg:pb-0"><Outlet context={{ openCart: () => setCartOpen(true), openCheckout: () => setCheckoutOpen(true) }} /></main>
      <Footer reset={reset} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); if (!user) { nav('/login?next=/courses?checkout=1'); return } setCheckoutOpen(true) }} />
      <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
      <Toasts />
      <WhatsAppButton />
      <div className="fixed bottom-0 inset-x-0 lg:hidden z-30 bg-white/95 backdrop-blur border-t border-[var(--border)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex gap-2">
        <Link to="/admissions/apply" className="flex-1 h-11 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-[#0b2a4a] font-semibold">Apply</Link>
        <a href={waLink()} target="_blank" rel="noreferrer" className="flex-1 h-11 inline-flex items-center justify-center rounded-lg bg-[var(--ink)] text-white font-medium">WhatsApp</a>
      </div>
      {cookie && <div className="fixed bottom-24 lg:bottom-6 left-4 right-4 lg:left-auto lg:max-w-md z-40 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-sm p-4 text-sm"><p className="text-[var(--muted)] mb-2">This site uses essential storage and cookies to keep you signed in and save your progress.</p><div className="flex gap-2"><button onClick={() => { localStorage.setItem('cct:cookie', '1'); setCookie(false) }} className="h-9 px-3 rounded-lg bg-[var(--ink)] text-white">Accept</button><button onClick={() => setCookie(false)} className="h-9 px-3 rounded-lg border border-[var(--border)]">Dismiss</button></div></div>}
    </div>
  )
}

function navCls(active: boolean) { return `px-3 py-2 rounded-lg ${active ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'}` }

function MegaMenu({ label, items }: { label: string; items: [string, string][] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen(v => !v)} className="px-3 py-2 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] inline-flex items-center gap-1 whitespace-nowrap" aria-expanded={open}>{label}<ChevronDown size={14} /></button>
      {open && <div className="absolute left-0 top-full pt-1"><div className="w-64 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-lg p-1">{items.map(([to, t]) => <Link key={to} to={to} className="block px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] text-[var(--muted)]" onClick={() => setOpen(false)}>{t}</Link>)}</div></div>}
    </div>
  )
}

function MobileMenu({ onClose, user, signOut }: any) {
  const groups = useMemo(() => ([
    { label: 'About', items: [['/about','Who we are'],['/about/accreditation','Accreditation & affiliations'],['/about/leadership','Leadership'],['/about/governance','Governance'],['/handbook','Student handbook'],['/official-notice','Official notice']] },
    { label: 'Programmes', items: [['/programmes','All programmes'],['/programmes/certificate-diploma','Certificate & Diploma'],['/programmes/bachelor','Bachelor'],['/programmes/graduate','Graduate'],['/programmes/professional','Professional'],['/academics','Academics & policies'],['/departments','Departments']] },
    { label: 'Admissions', items: [['/admissions','How to apply'],['/admissions/requirements','Entry requirements'],['/fees','Fees & scholarships'],['/admissions/status','Check status'],['/faq','FAQ']] },
    { label: 'Research & Ministry', items: [['/research','Research areas'],['/publications','Publications'],['/chaplain-corps','Chaplain Corps']] },
  ]), [])
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-sm bg-[var(--surface)] p-5 overflow-auto">
        <div className="flex justify-between items-center mb-4"><Logo compact /><button onClick={onClose} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close menu"><X /></button></div>
        <nav className="flex flex-col gap-1 text-sm">
          <Link to="/" onClick={onClose} className="px-3 py-3 rounded-lg hover:bg-[var(--surface-2)] font-medium">Home</Link>
          {groups.map((g) => (
            <div key={g.label} className="border border-[var(--border)] rounded-lg overflow-hidden">
              <button onClick={() => setOpen(open === g.label ? null : g.label)} className="w-full flex items-center justify-between px-3 py-3 text-left font-medium"><span>{g.label}</span><ChevronDown size={16} className={`transition-transform ${open === g.label ? 'rotate-180' : ''}`} /></button>
              {open === g.label && <div className="pb-2 px-2">{g.items.map(([to, l]) => <Link key={to} to={to} onClick={onClose} className="block px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] text-[var(--muted)]">{l}</Link>)}</div>}
            </div>
          ))}
          <Link to="/courses" onClick={onClose} className="px-3 py-3 rounded-lg hover:bg-[var(--surface-2)] font-medium">Short Courses</Link>
          <Link to="/verify" onClick={onClose} className="px-3 py-3 rounded-lg hover:bg-[var(--surface-2)] font-medium">Verify Credential</Link>
          <div className="px-3 py-2"><OurApproachModal label="Our Approach" /></div>
          <Link to="/admissions/apply" onClick={onClose} className="px-3 py-3 rounded-lg bg-[var(--accent)] text-[#0b2a4a] font-semibold text-center mt-2">Apply now</Link>
          {user ? <><Link to="/portal" onClick={onClose} className="px-3 py-3 rounded-lg hover:bg-[var(--surface-2)]">Student Portal</Link><button onClick={signOut} className="text-left px-3 py-3 rounded-lg hover:bg-[var(--surface-2)] text-rose-700">Sign out</button></> : <Link to="/login?next=/portal" onClick={onClose} className="px-3 py-3 rounded-lg hover:bg-[var(--surface-2)]">Student Portal</Link>}
        </nav>
      </div>
    </div>
  )
}

function Footer({ reset }: { reset: () => void }) {
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  return (
    <footer id="site-footer" className="bg-[var(--ink)] text-slate-200 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-2 lg:grid-cols-4 gap-10 text-sm">
        <div>
          <div className="mb-4"><Logo compact light /></div>
          <p className="text-slate-300 mb-3">{brand.tagline}</p>
          <ul className="space-y-2 text-slate-300">
            <li className="flex gap-2"><MapPin size={16} className="mt-0.5 text-[var(--accent)] shrink-0" /><span>{brand.address}</span></li>
            <li className="flex gap-2"><Mail size={16} className="mt-0.5 text-[var(--accent)] shrink-0" /><a href={`mailto:${brand.email}`} className="hover:text-white break-all">{brand.email}</a></li>
            <li className="flex gap-2"><Phone size={16} className="mt-0.5 text-[var(--accent)] shrink-0" /><div>{brand.whatsappNumbers.map(n => <a key={n} href={waLink(n)} target="_blank" rel="noreferrer" className="block hover:text-white">WhatsApp: {n}</a>)}</div></li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-white mb-3">Programmes</h3>
          <ul className="space-y-2 text-slate-300">
            <li><Link to="/programmes" className="hover:text-white">All programmes</Link></li>
            <li><Link to="/programmes/certificate-diploma" className="hover:text-white">Certificate & Diploma</Link></li>
            <li><Link to="/programmes/bachelor" className="hover:text-white">Bachelor</Link></li>
            <li><Link to="/programmes/graduate" className="hover:text-white">Graduate</Link></li>
            <li><Link to="/programmes/professional" className="hover:text-white">Professional</Link></li>
            <li><Link to="/academics" className="hover:text-white">Academics & policies</Link></li>
            <li><Link to="/departments" className="hover:text-white">Departments</Link></li>
            <li><Link to="/courses" className="hover:text-white">Short Courses</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-white mb-3">Admissions & Portal</h3>
          <ul className="space-y-2 text-slate-300">
            <li><Link to="/admissions" className="hover:text-white">How to apply</Link></li>
            <li><Link to="/admissions/requirements" className="hover:text-white">Entry requirements</Link></li>
            <li><Link to="/fees" className="hover:text-white">Fees & scholarships</Link></li>
            <li><Link to="/admissions/apply" className="hover:text-white">Apply now</Link></li>
            <li><Link to="/admissions/status" className="hover:text-white">Check application status</Link></li>
            <li><Link to="/portal" className="hover:text-white">Student Portal</Link></li>
            <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-white mb-3">Company</h3>
          <ul className="space-y-2 text-slate-300 mb-5">
            <li><Link to="/about" className="hover:text-white">About</Link></li>
            <li><Link to="/about/governance" className="hover:text-white">Governance</Link></li>
            <li><Link to="/about/accreditation" className="hover:text-white">Accreditation</Link></li>
            <li><Link to="/handbook" className="hover:text-white">Student handbook</Link></li>
            <li><Link to="/research" className="hover:text-white">Research & Ministry</Link></li>
            <li><Link to="/news" className="hover:text-white">News</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link to="/official-notice" className="hover:text-white">Official Notice</Link></li>
          </ul>
          <h4 className="font-medium text-white mb-2">Newsletter</h4>
          <p className="text-slate-300 mb-2">Get updates from CCTSRC.</p>
          <form onSubmit={(e) => { e.preventDefault(); setSubscribed(true); submitMessage({ type: 'newsletter', email }).catch(() => undefined) }} className="flex gap-2">
            <label className="sr-only" htmlFor="footer-newsletter">Email address</label>
            <input id="footer-newsletter" type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="Email address" className="flex-1 min-w-0 h-10 rounded-lg px-3 text-[var(--ink)] bg-[var(--surface)]" />
            <button className="h-10 px-3 rounded-lg bg-[var(--accent)] text-[#0b2a4a] font-medium">Join</button>
          </form>
          {subscribed && <p className="text-xs text-[#f3d27a] mt-2">Thanks for subscribing.</p>}
          {demoMode && <p className="text-[11px] text-slate-400 mt-2">Demo mode: data is stored in this browser.</p>}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 text-xs sm:text-sm text-slate-300 space-y-2">
          <p>Accredited by IAATI · Affiliated with TCUA (USA) · Partnered with La Plage Meta Verse, Abuja · NUC, ACTS & Nigerian Chaplaincy Council recognition in progress · Registered with CAC (RC {brand.rcNumber}) · <Link to="/about/accreditation" className="underline hover:text-white">Accreditation details</Link> · <Link to="/official-notice" className="underline hover:text-white">Official Notice</Link></p>
          <p className="text-slate-400 leading-relaxed max-w-5xl">{officialNotice} <Link to="/official-notice" className="underline hover:text-white">Read full notice</Link></p>
          <div className="flex flex-col sm:flex-row gap-2 justify-between pt-1">
            <p>© {new Date().getFullYear()} {brand.name}. <Link to="/terms" className="inline-flex items-center min-h-11 px-1 -mx-1 underline hover:text-white">Terms</Link> · <Link to="/privacy" className="inline-flex items-center min-h-11 px-1 -mx-1 underline hover:text-white">Privacy</Link></p>
            {demoMode && <p><button onClick={reset} className="underline hover:text-white">Reset demo data</button></p>}
          </div>
        </div>
      </div>
    </footer>
  )
}

export function AuthLayout() {
  return <><StagingBanner /><div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg)]"><div className="flex flex-col justify-center px-4 sm:px-8 py-10"><div className="w-full max-w-md mx-auto"><Link to="/" className="inline-flex items-center gap-2 mb-8"><Logo /></Link><Outlet/></div></div><div className="hidden lg:flex relative bg-gradient-to-br from-[#0b2a4a] via-[#123a63] to-slate-900 text-white p-10 items-center justify-center overflow-hidden"><div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,160,23,0.18),transparent_55%)]" /><div className="relative max-w-md"><p className="text-[var(--accent)] font-semibold mb-2">{brand.tagline}</p><h2 className="font-display text-3xl font-semibold mb-3">{brand.heroTitle}</h2><p className="text-slate-200">{brand.heroSub}</p></div></div><Toasts/></div></>
}

export function AppLayout() { // portal
  useNoIndex()
  const cartCount = useLmsStore(s => s.cart.length)
  const { user } = useAuth()
  const signOut = useLmsStore(s => s.signOut)
  const [cartOpen, setCartOpen] = useState(false); const [checkoutOpen, setCheckoutOpen] = useState(false)
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  useEffect(() => { if (params.get('checkout') === '1' && user) { setCheckoutOpen(true); params.delete('checkout'); setParams(params, { replace: true }) } }, [params, user, setParams])
  return <div className="min-h-screen bg-[var(--bg)]"><StagingBanner /><header className="sticky top-0 z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between"><Link to="/" className="flex items-center gap-2 shrink-0"><Logo compact /><span className="text-sm text-slate-500 ml-1">Portal</span></Link><nav className="flex items-center gap-2 text-sm min-w-0 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-testid="portal-nav"><NavLink to="/portal" end className={({isActive})=>navCls(isActive)} data-testid="nav-portal-overview">Overview</NavLink><NavLink to="/my-courses" className={({isActive})=>navCls(isActive)} data-testid="nav-my-courses">My learning</NavLink><NavLink to="/courses" className={({isActive})=>navCls(isActive)} data-testid="nav-courses">Short Courses</NavLink><button onClick={()=>setCartOpen(true)} className="relative h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" data-testid="portal-open-cart"><ShoppingCart size={20}/>{cartCount>0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-[var(--ink)] text-white text-xs flex items-center justify-center">{cartCount}</span>}</button>{user && <button onClick={async()=>{await signOut(); nav('/')}} className="text-[var(--muted)] hover:text-[var(--ink)] px-2" data-testid="nav-signout">Sign out</button>}</nav></div></header><main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-8"><Outlet context={{ openCart: () => setCartOpen(true), openCheckout: () => setCheckoutOpen(true) }} /></main><CartDrawer open={cartOpen} onClose={()=>setCartOpen(false)} onCheckout={()=>{setCartOpen(false); setCheckoutOpen(true)}} /><CheckoutModal open={checkoutOpen} onClose={()=>setCheckoutOpen(false)} /><Toasts/><WhatsAppButton/></div>
}
export function ReaderLayout(){ return <div><StagingBanner /><Outlet/></div> }
