import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { OfficialNotice } from '../components/OfficialNotice'
import { brand, waLink } from '../config/brand'
import { supabase } from '../lib/supabase/client'
import { submitApplication, lookupApplicationStatus } from '../lib/api/applications'
import { dbStatusToLabel } from '../lib/admissions'
import { canUseCanonicalLocalFallback, isSupabaseMode } from '../lib/dataGuard'

type AppData = { ref: string; status: string; programmeLevel: string; specialization: string; mode: string; name: string; email: string; phone: string; location: string; education: string; background: string; faith: string; docs: string[]; acknowledged: boolean; submittedAt: string }
const DRAFT = 'cct:apply-draft' // device-local draft (allowed)
const LOCAL_APPS_KEY = 'cct:applications'

function readLocalApps(): AppData[] {
  if (!canUseCanonicalLocalFallback()) return []
  try { return JSON.parse(localStorage.getItem(LOCAL_APPS_KEY) || '[]') } catch { return [] }
}
function writeLocalApps(a: AppData[]) {
  if (!canUseCanonicalLocalFallback()) throw new Error('Canonical local application storage is disabled in supabase mode.')
  localStorage.setItem(LOCAL_APPS_KEY, JSON.stringify(a))
}

export function AdmissionsPage(){
  useTitle('Admissions')
  return <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10"><h1 className="font-display text-4xl font-semibold mb-2">Admissions</h1><p className="text-[var(--muted)] mb-8 max-w-3xl">How to apply to CCTSRC programmes. Students of any religion or none may apply — no doctrinal or religious test is required for admission to any programme.</p>
    <div className="grid md:grid-cols-3 gap-4 mb-8">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="font-semibold mb-2">1. Choose a programme</h2><p className="text-sm text-[var(--muted)]">Review programme levels, durations, and curricula that fit your calling and goals.</p></div>
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="font-semibold mb-2">2. Submit your application</h2><p className="text-sm text-[var(--muted)]">Complete the online application form, upload your documents and acknowledge the Official Notice.</p></div>
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="font-semibold mb-2">3. Interview & enrolment</h2><p className="text-sm text-[var(--muted)]">Shortlisted applicants are interviewed (in person or virtually), then admitted — unconditionally, provisionally or conditionally. Applications remain valid for one year.</p></div>
    </div>
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 mb-8">
      <h2 className="font-semibold mb-2">What you need, by level</h2>
      <p className="text-sm text-[var(--muted)] mb-3">From a secondary school certificate for certificates, to a bachelor's degree for master's study, to a master's degree and a 3,000-word research proposal for PhD study — every applicant signs the Interfaith Ethics Pledge.</p>
      <div className="flex flex-wrap gap-3">
        <Link to="/admissions/requirements" className="text-sm text-[var(--accent-text)] underline">Full entry requirements →</Link>
        <Link to="/fees" className="text-sm text-[var(--accent-text)] underline">Fees & scholarships →</Link>
        <Link to="/academics" className="text-sm text-[var(--accent-text)] underline">Academic policies →</Link>
      </div>
    </div>
    <div className="flex flex-wrap gap-3 mb-8"><Link to="/admissions/apply" className="h-11 px-5 inline-flex items-center rounded-lg bg-[var(--ink)] text-white">Apply now</Link><Link to="/admissions/status" className="h-11 px-5 inline-flex items-center rounded-lg border border-[var(--border)]">Check application status</Link><Link to="/admissions/requirements" className="h-11 px-5 inline-flex items-center rounded-lg border border-[var(--border)]">Entry requirements</Link><Link to="/fees" className="h-11 px-5 inline-flex items-center rounded-lg border border-[var(--border)]">Fees</Link></div>
    <OfficialNotice />
  </div>
}

const steps=['Programme','Personal details','Education & background','Faith tradition','Documents','Review & submit']
export function ApplyPage(){
  useTitle('Apply')
  const [step,setStep]=useState(0)
  const [done,setDone]=useState<AppData|null>(null)
  const [submitErr,setSubmitErr]=useState('')
  const [draft,setDraft]=useState<any>(()=>{ try{ return JSON.parse(localStorage.getItem(DRAFT)||'{}') }catch{return {}} })
  const d = { programmeLevel:'Certificate', specialization:'', mode:'Online', name:'', email:'', phone:'', location:'', education:'', background:'', faith:'', docs:[] as string[], acknowledged:false, ...draft }
  useEffect(()=>{ localStorage.setItem(DRAFT, JSON.stringify(d)) }, [JSON.stringify(d)])
  const update=(p:any)=>setDraft((x:any)=>({ ...x, ...p }))
  const canNext=()=>{
    if(step===0) return !!d.programmeLevel && !!d.mode && (d.programmeLevel==='Master' || d.programmeLevel==='PhD' ? true : true)
    if(step===1) return d.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) && d.phone.trim() && d.location.trim()
    if(step===2) return d.education.trim() && d.background.trim()
    if(step===3) return true
    if(step===4) return true
    if(step===5) return d.acknowledged
    return false
  }
  const submit=async()=>{
    setSubmitErr('')
    if (!d.acknowledged) { setSubmitErr('Acknowledge the Official Notice before submitting.'); return }
    if (supabase) {
      try {
        const res = await submitApplication({
          programmeLevel:d.programmeLevel, specialization:d.specialization||'', mode:d.mode,
          name:d.name, email:d.email, phone:d.phone, location:d.location, faith:d.faith||'',
          education:d.education, background:d.background, docs:d.docs||[], acknowledged:true,
        })
        localStorage.removeItem(DRAFT)
        setDone({ ref:res.reference, status:dbStatusToLabel(res.status), programmeLevel:d.programmeLevel, specialization:d.specialization||'', mode:d.mode, name:d.name, email:d.email.toLowerCase(), phone:d.phone, location:d.location, education:d.education, background:d.background, faith:d.faith||'', docs:d.docs||[], acknowledged:true, submittedAt:new Date().toISOString() })
      } catch (e:any) { setSubmitErr(e?.message || 'Could not submit the application — please try again.') }
      return
    }
    if (isSupabaseMode) {
      setSubmitErr('Applications service is unavailable. Please check your connection and try again.')
      return
    }
    const ref = `CCT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`
    const app: AppData = { ref, status:'Received', programmeLevel:d.programmeLevel, specialization:d.specialization||'', mode:d.mode, name:d.name, email:d.email.toLowerCase(), phone:d.phone, location:d.location, education:d.education, background:d.background, faith:d.fath||d.faith||'', docs:d.docs||[], acknowledged:!!d.acknowledged, submittedAt: new Date().toISOString() }
    const apps=readLocalApps(); apps.unshift(app); writeLocalApps(apps); localStorage.removeItem(DRAFT); setDone(app)
  }
  if(done) return <div className="mx-auto max-w-2xl px-4 py-10"><div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 text-center"><h1 className="font-display text-3xl font-semibold mb-2">Application submitted</h1><p className="text-[var(--muted)] mb-2">Your reference number:</p><p className="text-2xl font-mono font-semibold text-[#0b2a4a] mb-4">{done.ref}</p><div className="text-left bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-4 mb-4 text-sm text-[var(--muted)]"><p className="font-medium mb-1">Next steps</p><ul className="list-disc pl-5 space-y-1"><li>Save your reference number for status checks.</li><li>Admissions may contact you via email or WhatsApp for guidance.</li><li>Use the status lookup page to view your application status.</li></ul></div><div className="flex flex-col sm:flex-row gap-2 justify-center"><a href={waLink(brand.whatsappNumbers[0], `Hello CCTSRC Admissions, I submitted application ${done.ref}.`)} target="_blank" rel="noreferrer" className="h-11 px-5 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white">Message Admissions on WhatsApp</a><Link to={`/admissions/status?ref=${encodeURIComponent(done.ref)}&email=${encodeURIComponent(done.email)}`} className="h-11 px-5 inline-flex items-center justify-center rounded-lg border border-[var(--border)]">Check status</Link></div></div></div>
  return <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10"><h1 className="font-display text-3xl font-semibold mb-2">Application form</h1><p className="text-[var(--muted)] mb-4">{supabase ? 'Your application is submitted securely to Admissions.' : (isSupabaseMode ? 'Applications service is currently unavailable. Please try again later.' : 'Application data is saved in this browser only on this device.')}</p>
    <div className="mb-6"><div className="flex justify-between text-sm text-[var(--muted)] mb-2"><span>Step {step+1} of {steps.length}: {steps[step]}</span><span>{Math.round(((step+1)/steps.length)*100)}%</span></div><div className="h-2 bg-slate-200 rounded-full"><div className="h-full bg-[var(--ink)] rounded-full" style={{width:`${((step+1)/steps.length)*100}%`}}/></div></div>
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4">
      {step===0 && <><div><label className="block text-sm font-medium mb-1">Programme level</label><select value={d.programmeLevel} onChange={e=>update({programmeLevel:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3">{['Certificate','Diploma','Bachelor','Master','PhD','Professional'].map(x=><option key={x}>{x}</option>)}</select></div>
        {(d.programmeLevel==='Master'||d.programmeLevel==='PhD') && <div><label className="block text-sm font-medium mb-1">Specialization (if applicable)</label><input value={d.specialization} onChange={e=>update({specialization:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3" placeholder="e.g. Practical Theology"/></div>}
        <div><label className="block text-sm font-medium mb-1">Mode</label><select value={d.mode} onChange={e=>update({mode:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3">{['Online','On-campus'].map(x=><option key={x}>{x}</option>)}</select></div></>}
      {step===1 && <div className="grid sm:grid-cols-2 gap-3"><Field label="Full name"><input value={d.name} onChange={e=>update({name:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field><Field label="Email"><input type="email" value={d.email} onChange={e=>update({email:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field><Field label="WhatsApp phone"><input value={d.phone} onChange={e=>update({phone:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field><Field label="State/Country"><input value={d.location} onChange={e=>update({location:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field></div>}
      {step===2 && <><Field label="Education background"><textarea value={d.education} onChange={e=>update({education:e.target.value})} rows={4} className="w-full border border-[var(--border)] rounded-lg p-3"/></Field><Field label="Ministry/service background"><textarea value={d.background} onChange={e=>update({background:e.target.value})} rows={4} className="w-full border border-[var(--border)] rounded-lg p-3"/></Field></>}
      {step===3 && <div><label className="block text-sm font-medium mb-1">Faith tradition (optional)</label><input value={d.faith} onChange={e=>update({faith:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-lg px-3" placeholder="Optional"/><p className="text-sm text-[var(--muted)] mt-2">This is optional and used only to tailor guidance. It is never required.</p></div>}
      {step===4 && <div><label className="block text-sm font-medium mb-1">Documents</label><input type="file" multiple onChange={e=>{ const names=Array.from(e.target.files||[]).map(f=>f.name); update({docs:[...(d.docs||[]), ...names]}) }} className="block w-full text-sm"/><p className="text-sm text-[var(--muted)] mt-2">File names are recorded with your application; file contents are never uploaded from this form.</p>{(d.docs||[]).length>0 && <ul className="mt-2 text-sm list-disc pl-5">{d.docs.map((n:string,i:number)=><li key={i}>{n}</li>)}</ul>}</div>}
      {step===5 && <div className="space-y-4"><div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-4 text-sm text-[var(--muted)] space-y-1"><p><strong>Programme:</strong> {d.programmeLevel} {d.specialization?`(${d.specialization})`:''} · {d.mode}</p><p><strong>Name:</strong> {d.name}</p><p><strong>Email:</strong> {d.email}</p><p><strong>Phone:</strong> {d.phone}</p><p><strong>Location:</strong> {d.location}</p><p><strong>Documents:</strong> {(d.docs||[]).join(', ')||'None'}</p></div><OfficialNotice /><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={!!d.acknowledged} onChange={e=>update({acknowledged:e.target.checked})} className="mt-1"/><span>I have read and acknowledge the Official Notice above. (Required)</span></label></div>}
      <div className="flex justify-between pt-2"><button onClick={()=>setStep(s=>Math.max(0,s-1))} disabled={step===0} className="h-10 px-4 rounded-lg border border-[var(--border)] disabled:opacity-40">Back</button>{step<steps.length-1 ? <button onClick={()=>setStep(s=>s+1)} disabled={!canNext()} className="h-10 px-4 rounded-lg bg-[var(--ink)] text-white disabled:opacity-50">Next</button> : <button onClick={submit} disabled={!canNext()} className="h-10 px-4 rounded-lg bg-[var(--ink)] text-white disabled:opacity-50">Submit application</button>}</div>
      {submitErr && <p className="mt-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{submitErr}</p>}
    </div>
  </div>
}

export function StatusPage(){
  useTitle('Check application status')
  const params = new URLSearchParams(location.search)
  const [ref,setRef]=useState(params.get('ref')||''); const [email,setEmail]=useState(params.get('email')||''); const [res,setRes]=useState<AppData|null|undefined>(undefined)
  const [looking,setLooking]=useState(false); const [err,setErr]=useState('')
  const lookup=async(e?:any)=>{
    e?.preventDefault(); setErr('')
    if (supabase) {
      setLooking(true)
      try {
        const r = await lookupApplicationStatus(ref, email)
        setRes(r.found ? {
          ref:r.reference!, status:dbStatusToLabel(r.status!), programmeLevel:r.programme_level??'', specialization:r.specialization??'',
          mode:'', name:'', email:email.trim().toLowerCase(), phone:'', location:'', education:'', background:'', faith:'',
          docs:[], acknowledged:true, submittedAt:r.submitted_at??'',
        } : null)
      } catch (e:any) { setRes(undefined); setErr(e?.message || 'Lookup failed — please try again.') }
      setLooking(false)
      return
    }
    if (isSupabaseMode) {
      setRes(undefined)
      setErr('Application status service is unavailable. Please check your connection and try again.')
      return
    }
    const apps=readLocalApps(); const f=apps.find(a=>a.ref.trim().toUpperCase()===ref.trim().toUpperCase() && a.email===email.trim().toLowerCase()); setRes(f||null)
  }
  useEffect(()=>{ if(ref && email) lookup() },[])
  return <div className="mx-auto max-w-xl px-4 py-10"><h1 className="font-display text-3xl font-semibold mb-2">Check application status</h1><p className="text-[var(--muted)] mb-6">{!canUseCanonicalLocalFallback() ? 'Enter the reference number from your confirmation and the email you applied with.' : 'Applications are looked up from this browser. Enter the reference number from your confirmation and the email you applied with.'}</p>
    <form onSubmit={lookup} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3"><Field label="Reference number"><input value={ref} onChange={e=>setRef(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field><Field label="Email"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></Field><button disabled={looking} className="h-11 px-5 rounded-lg bg-[var(--ink)] text-white disabled:opacity-50">{looking?'Checking…':'Check status'}</button></form>
    {err && <p className="mt-4 text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{err}</p>}
    {res===null && <p className="mt-4 text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">No application found for that reference and email.</p>}
    {res && <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4"><p><strong>Reference:</strong> {res.ref}</p><p><strong>Status:</strong> {res.status}</p><p><strong>Programme:</strong> {res.programmeLevel} {res.specialization?`(${res.specialization})`:''}</p>{!supabase && <p className="text-sm text-[var(--muted)] mt-2">This application is stored locally in your browser.</p>}</div>}
  </div>
}
function Field({label,children}:{label:string;children:any}){ return <div><label className="block text-sm font-medium mb-1">{label}</label>{children}</div> }
