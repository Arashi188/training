import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { auth } from '../../lib/auth/AuthService'
import { ensureDemoAccount } from '../../lib/auth/seedDemo'
import { useLmsStore } from '../../store/useLmsStore'
import { useTitle } from '../../lib/titles'
import { authErrorMessages, isDuplicateEmailError } from '../../lib/auth/errors'
import { postAuthHome } from '../../lib/auth/redirect'
import { suggestEmail } from '../../lib/auth/emailHints'
import { SignupConfirmation } from './SignupConfirmation'

function Field({label,error,children,htmlFor}:{label:string;error?:string;children:any;htmlFor?:string}){
  return <div><label htmlFor={htmlFor} className="block text-sm font-medium mb-1 text-slate-800">{label}</label>{children}{error && <p className="text-sm text-rose-700 mt-1">{error}</p>}</div>
}
function checkPw(pw:string){ const list=[{label:'At least 8 characters',ok:pw.length>=8},{label:'Contains a number',ok:/\d/.test(pw)},{label:'Contains uppercase and lowercase letters',ok:/[a-z]/.test(pw)&&/[A-Z]/.test(pw)},{label:'Contains a symbol',ok:/[^A-Za-z0-9]/.test(pw)}]; const score=list.filter(x=>x.ok).length; return {list,score,ok:score>=3 && pw.length>=8} }
function homeFor(user: any, next: string | null) {
  // Shared rule: admins land in /admin, everyone else honours `next`.
  return postAuthHome(user, next)
}

export function LoginPage() {
  useTitle('Sign in')
  const nav = useNavigate(); const [p]=useSearchParams(); const next = p.get('next')
  const refresh = useLmsStore(s=>s.refreshAfterAuth)
  const loginDemo = useLmsStore(s=>s.loginWithDemo)
  const demoEnabled = String(import.meta.env.VITE_DEMO_MODE ?? '').toLowerCase() === 'true'
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('')
  const [show,setShow]=useState(false); const [err,setErr]=useState(''); const [loading,setLoading]=useState(false)
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setErr(''); setLoading(true)
    // Make sure the seeded local accounts (incl. admin) exist before checking
    // credentials — awaited so a first-ever visit can sign in immediately.
    await ensureDemoAccount().catch(()=>undefined)
    const res=await auth.signIn({email,password})
    setLoading(false)
    if(!res.ok){ setErr(res.error || authErrorMessages.GENERIC); return }
    if ('needsEmailConfirmation' in res) { setErr('Please confirm your email address before signing in. Check your inbox for the confirmation link.'); return }
    refresh(res.user)
    nav(homeFor(res.user, next), { replace:true })
  }
  return <div>
    <h1 className="text-2xl font-semibold mb-1">Sign in</h1>
    <p className="text-[var(--muted)] mb-6">Sign in with your email and password.</p>
    <form onSubmit={submit} className="space-y-4" noValidate data-testid="login-form">
      <Field label="Email" htmlFor="login-email"><input id="login-email" data-testid="login-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field>
      <Field label="Password" htmlFor="login-password"><div className="relative"><input id="login-password" data-testid="login-password" type={show?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3 pr-10"/><button type="button" onClick={()=>setShow(v=>!v)} className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center text-slate-500" aria-label={show?'Hide password':'Show password'}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></Field>
      <div className="flex items-center justify-end text-sm"><Link to="/forgot-password" className="text-[var(--accent-text)] hover:underline">Forgot password?</Link></div>
      <div aria-live="polite">{err && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{err}</p>}</div>
      <button type="submit" data-testid="login-submit" disabled={loading} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50">{loading?'Signing in...':'Sign in'}</button>
    </form>
    {demoEnabled && <button type="button" disabled={loading} onClick={async()=>{setErr(''); setLoading(true); const r=await loginDemo(); setLoading(false); if(r.ok) nav('/courses', {replace:true}); else setErr(r.error||authErrorMessages.GENERIC)}} className="w-full h-11 mt-3 rounded-lg border border-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--surface-2)] font-medium disabled:opacity-50">Use demo account</button>}
    <p className="text-sm text-[var(--muted)] mt-4">Don't have an account? <Link to={`/signup${next?`?next=${encodeURIComponent(next)}`:''}`} className="inline-flex items-center min-h-11 px-1 -mx-1 text-[var(--accent-text)] hover:underline">Create one</Link></p>
  </div>
}

export function SignupPage() {
  useTitle('Create account')
  const nav = useNavigate(); const [p]=useSearchParams(); const next = p.get('next')
  const refresh = useLmsStore(s=>s.refreshAfterAuth)
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [terms,setTerms]=useState(false)
  const [show,setShow]=useState(false); const [err,setErr]=useState(''); const [duplicate,setDuplicate]=useState(false); const [loading,setLoading]=useState(false); const [touched,setTouched]=useState<any>({})
  const [confirmEmail,setConfirmEmail]=useState<string|null>(null)
  const emailRef = useRef<HTMLInputElement|null>(null)
  // Common provider typos (gmial.com, gamil.com, ...) -> a suggested fix the
  // user can accept, or explicitly keep by confirming the address.
  const suggestion = useMemo(()=>suggestEmail(email), [email])
  const [typoConfirmed,setTypoConfirmed]=useState(false)
  const showSuggestion = !!suggestion && !typoConfirmed && suggestion !== email.trim().toLowerCase()
  const rules = useMemo(()=>checkPw(password), [password])
  const valid = name.trim().length>1 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && rules.ok && terms
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setTouched({name:1,email:1,password:1,terms:1}); setDuplicate(false)
    // A likely typo blocks submit once so the suggestion can be reviewed;
    // "Use this address anyway" clears it for intentional custom domains.
    if (showSuggestion) { emailRef.current?.focus(); return }
    if(!valid) return
    setErr(''); setLoading(true)
    const res=await auth.signUp({name,email,password})
    setLoading(false)
    if(!res.ok){
      const msg = res.error || authErrorMessages.GENERIC
      setErr(msg)
      if (isDuplicateEmailError({ message: msg }) || msg === authErrorMessages.DUPLICATE) setDuplicate(true)
      return
    }
    if ('needsEmailConfirmation' in res && res.needsEmailConfirmation) {
      setConfirmEmail(res.email)
      return
    }
    refresh((res as any).user)
    nav(next || '/onboarding', { replace:true })
  }
  if (confirmEmail) return <SignupConfirmation
    email={confirmEmail}
    next={next}
    onEditEmail={()=>{ setConfirmEmail(null); setTypoConfirmed(false); setTimeout(()=>emailRef.current?.focus(), 0) }}
  />
  return <div>
    <h1 className="text-2xl font-semibold mb-1">Create your account</h1>
    <p className="text-[var(--muted)] mb-6">Start learning for free.</p>
    <form onSubmit={submit} className="space-y-4" noValidate data-testid="signup-form">
      <Field label="Full name" htmlFor="signup-name" error={touched.name && name.trim().length<2 ? 'Enter your full name.':''}><input id="signup-name" autoComplete="name" required value={name} onBlur={()=>setTouched((t:any)=>({...t,name:1}))} onChange={e=>setName(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field>
      <Field label="Email" htmlFor="signup-email" error={touched.email && !showSuggestion && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?'Enter a valid email address.':''}>
        <input id="signup-email" data-testid="signup-email" ref={emailRef} type="email" autoComplete="email" required value={email}
          onBlur={()=>setTouched((t:any)=>({...t,email:1}))}
          onChange={e=>{ setEmail(e.target.value); setTypoConfirmed(false) }}
          aria-invalid={showSuggestion || undefined}
          aria-describedby={showSuggestion ? 'signup-email-suggestion' : undefined}
          className={`w-full h-11 border rounded-lg px-3 ${showSuggestion ? 'border-amber-400' : 'border-[var(--border)]'}`}/>
        {showSuggestion && (
          <div id="signup-email-suggestion" role="status" data-testid="signup-email-suggestion" className="cct-soft-in mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p>Did you mean <strong className="font-semibold">{suggestion}</strong>?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" data-testid="signup-use-suggestion" onClick={()=>{ setEmail(suggestion!); setTypoConfirmed(false); setTouched((t:any)=>({...t,email:1})) }}
                className="inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 font-medium text-white hover:bg-amber-700">Use suggestion</button>
              <button type="button" data-testid="signup-keep-email" onClick={()=>{ setTypoConfirmed(true); setTouched((t:any)=>({...t,email:1})) }}
                className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-white px-3 font-medium text-amber-900 hover:bg-amber-100">Use this address anyway</button>
            </div>
            <p className="mt-2 text-xs text-amber-800">Only continue if this really is your address (for example a custom domain).</p>
          </div>
        )}
      </Field>
      <Field label="Password" htmlFor="signup-password"><div className="relative"><input id="signup-password" type={show?'text':'password'} autoComplete="new-password" required value={password} onBlur={()=>setTouched((t:any)=>({...t,password:1}))} onChange={e=>setPassword(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3 pr-10"/><button type="button" onClick={()=>setShow(v=>!v)} className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center text-slate-500" aria-label={show?'Hide password':'Show password'}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
        <div className="mt-2" aria-live="polite"><div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden"><div className={`h-full ${rules.score>=3?'bg-emerald-500':rules.score>=2?'bg-amber-500':'bg-rose-500'}`} style={{width:`${(rules.score/4)*100}%`}}/></div><p className="text-xs text-[var(--muted)] mt-1">Strength: {['Weak','Weak','Fair','Good','Strong'][rules.score]}</p>
        <ul className="text-xs text-[var(--muted)] mt-1 space-y-0.5">{rules.list.map(r=> <li key={r.label} className={r.ok?'text-emerald-700':'text-slate-500'}>{r.ok?'✓':'•'} {r.label}</li>)}</ul>
        {touched.password && !rules.ok && <p className="text-xs text-rose-700 mt-1">Please choose a stronger password that meets the rules above.</p>}
        </div></Field>
      <label className="flex items-center gap-2 min-h-11 text-sm text-[var(--muted)]"><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)} className="h-5 w-5 shrink-0"/> <span>I agree to the <Link to="/terms" className="inline-flex items-center min-h-11 px-0.5 -mx-0.5 text-[var(--accent-text)] underline">Terms</Link> and <Link to="/privacy" className="inline-flex items-center min-h-11 px-0.5 -mx-0.5 text-[var(--accent-text)] underline">Privacy Policy</Link>.</span></label>
      {touched.terms && !terms && <p className="text-sm text-rose-700">You must accept the terms to continue.</p>}
      <div aria-live="polite">{err && <div role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{err} {duplicate && <Link to={`/login${next?`?next=${encodeURIComponent(next)}`:''}`} className="inline-flex items-center min-h-11 px-1 -mx-1 underline font-medium ml-1">Sign in</Link>}</div>}</div>
      <button type="submit" disabled={loading} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50">{loading?'Creating account...':'Create account'}</button>
    </form>
    <p className="text-sm text-[var(--muted)] mt-4">Already have an account? <Link to={`/login${next?`?next=${encodeURIComponent(next)}`:''}`} className="inline-flex items-center min-h-11 px-1 -mx-1 text-[var(--accent-text)] hover:underline">Sign in</Link></p>
  </div>
}

export function ForgotPasswordPage() {
  useTitle('Forgot password')
  const [email,setEmail]=useState(''); const [sent,setSent]=useState(false); const [err,setErr]=useState(''); const [loading,setLoading]=useState(false)
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setErr(''); setLoading(true)
    const r=await auth.requestPasswordReset(email)
    setLoading(false)
    if ((r as any).ok === false) { setErr((r as any).error || authErrorMessages.GENERIC); return }
    setSent(true)
  }
  return <div>
    <h1 className="text-2xl font-semibold mb-1">Reset your password</h1>
    <p className="text-[var(--muted)] mb-6">Enter your email and we'll send you a link to reset your password.</p>
    {!sent ? <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email" htmlFor="forgot-email"><input id="forgot-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field>
      <div aria-live="polite">{err && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{err}</p>}</div>
      <button type="submit" disabled={loading} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50">{loading?'Sending...':'Send reset link'}</button>
    </form>
    : <div className="space-y-3"><div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 text-sm" aria-live="polite">If an account exists for <strong>{email}</strong>, we'll send a link to reset your password.</div><Link to="/login" className="block text-sm text-[var(--accent-text)] hover:underline">Back to sign in</Link></div>}
  </div>
}

export function ResetPasswordPage() {
  useTitle('Set new password')
  const [p]=useSearchParams(); const token=p.get('token')||''; const nav=useNavigate()
  const [pw,setPw]=useState(''); const [confirm,setConfirm]=useState(''); const [err,setErr]=useState(''); const [ok,setOk]=useState(false); const [loading,setLoading]=useState(false)
  const rules=useMemo(()=>checkPw(pw), [pw])
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setErr('')
    if(pw!==confirm){ setErr('Passwords do not match.'); return }
    if(!rules.ok){ setErr('Please choose a stronger password that meets the rules.'); return }
    setLoading(true)
    const r=await auth.resetPassword({token,password:pw})
    setLoading(false)
    if(!r.ok){ setErr(r.error || authErrorMessages.GENERIC); return }
    setOk(true); setTimeout(()=>nav('/login'),1200)
  }
  return <div>
    <h1 className="text-2xl font-semibold mb-1">Choose a new password</h1>
    <p className="text-[var(--muted)] mb-6">Enter and confirm your new password.</p>
    {ok ? <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3" aria-live="polite">Password updated. Redirecting to sign in...</div> : <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="New password" htmlFor="reset-password"><input id="reset-password" type="password" autoComplete="new-password" required value={pw} onChange={e=>setPw(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/>
        <p className="text-xs text-[var(--muted)] mt-1">Strength: {['Weak','Weak','Fair','Good','Strong'][rules.score]}</p>
        <ul className="text-xs text-[var(--muted)] mt-1 space-y-0.5">{rules.list.map(r=> <li key={r.label} className={r.ok?'text-emerald-700':'text-slate-500'}>{r.ok?'✓':'•'} {r.label}</li>)}</ul>
      </Field>
      <Field label="Confirm password" htmlFor="reset-confirm"><input id="reset-confirm" type="password" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field>
      <div aria-live="polite">{err && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{err}</p>}</div>
      <button type="submit" disabled={loading} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50">{loading?'Updating...':'Update password'}</button>
    </form>}
  </div>
}
