import { useState } from 'react'
import { useLmsStore } from '../../store/useLmsStore'
import { auth } from '../../lib/auth/AuthService'
import { useTitle } from '../../lib/titles'

export function AccountPage(){
  useTitle('Account')
  const session=useLmsStore(s=>s.session); const prefs=useLmsStore(s=>s.preferences); const setPrefs=useLmsStore(s=>s.setPreferences); const signOut=useLmsStore(s=>s.signOut)
  const [tab,setTab]=useState<'Profile'|'Security'|'Preferences'|'Data'>('Profile')
  const user=session.user!
  const [name,setName]=useState(user.name); const [msg,setMsg]=useState('')
  return <div><h1 className="text-2xl sm:text-3xl font-semibold mb-4">Account</h1>
    <div className="flex flex-wrap gap-2 mb-4">{(['Profile','Security','Preferences','Data'] as const).map(t=> <button key={t} onClick={()=>setTab(t)} className={`h-10 px-4 rounded-lg border ${tab===t?'bg-[var(--accent)] text-white border-[var(--accent)]':'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>{t}</button>)}</div>
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 max-w-2xl">
      {tab==='Profile' && <div className="space-y-4"><div className="flex items-center gap-3"><div className="h-14 w-14 rounded-full text-white font-semibold text-lg flex items-center justify-center" style={{background:user.avatarColor}}>{user.name.split(' ').map(p=>p[0]).slice(0,2).join('')}</div><div><p className="font-medium">{user.name}</p><p className="text-sm text-[var(--muted)]">{user.email}</p></div></div><div><label className="block text-sm font-medium mb-1">Name</label><input value={name} onChange={e=>setName(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></div><button onClick={async()=>{const r=await auth.updateProfile({userId:user.id,name}); if(r.ok){setMsg('Profile updated. Refreshing…'); useLmsStore.getState().initSession()} else setMsg(r.error)}} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Save profile</button>{msg && <p className="text-sm text-[var(--muted)]">{msg}</p>}</div>}
      {tab==='Security' && <SecurityTab userId={user.id} />}
      {tab==='Preferences' && <div className="space-y-4"><div><label className="block text-sm font-medium mb-1">Daily reading goal</label><div className="flex gap-2">{[5,10,20].map(m=> <button key={m} onClick={()=>setPrefs({dailyGoal:m})} className={`h-10 px-4 rounded-lg border ${(prefs.dailyGoal??10)===m?'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--accent-text)]':'border-[var(--border)]'}`}>{m} min</button>)}</div></div><div><label className="block text-sm font-medium mb-1">Reader text size</label><div className="flex gap-2">{(['s','m','l'] as const).map(s=> <button key={s} onClick={()=>useLmsStore.getState().setTextSize(s)} className={`h-10 px-4 rounded-lg border ${prefs.textSize===s?'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--accent-text)]':'border-[var(--border)]'}`}>{s.toUpperCase()}</button>)}</div></div></div>}
      {tab==='Data' && <DataTab userId={user.id} onDeleted={signOut} />}
    </div>
  </div>
}

function SecurityTab({userId}:{userId:string}){
  const [cur,setCur]=useState(''); const [nw,setNw]=useState(''); const [msg,setMsg]=useState(''); const [err,setErr]=useState('')
  return <div className="space-y-3"><div><label className="block text-sm font-medium mb-1">Current password</label><input type="password" value={cur} onChange={e=>setCur(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></div><div><label className="block text-sm font-medium mb-1">New password</label><input type="password" value={nw} onChange={e=>setNw(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3"/></div>{err && <p className="text-sm text-rose-700">{err}</p>}{msg && <p className="text-sm text-emerald-700">{msg}</p>}<button onClick={async()=>{setErr(''); setMsg(''); const r=await auth.changePassword({userId,currentPassword:cur,newPassword:nw}); if(!r.ok) setErr(r.error); else {setMsg('Password changed.'); setCur(''); setNw('')}}} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Change password</button></div>
}
function DataTab({userId,onDeleted}:{userId:string; onDeleted:()=>Promise<void>}){
  const [confirm,setConfirm]=useState('')
  const [delErr,setDelErr]=useState('')
  const download=()=>{ const data=localStorage.getItem(`lumen:v2:user:${userId}`)||'{}'; const blob=new Blob([data],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='cctsrc-account-data.json'; a.click(); URL.revokeObjectURL(a.href) }
  return <div className="space-y-4"><div><h3 className="font-medium mb-1">Download my data</h3><p className="text-sm text-[var(--muted)] mb-2">Export the data this browser holds for your account as JSON.</p><button onClick={download} className="h-10 px-4 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)]">Download JSON</button></div><div className="border-t border-[var(--border)] pt-4"><h3 className="font-medium text-rose-700 mb-1">Delete account</h3><p className="text-sm text-[var(--muted)] mb-2">Type <strong>DELETE</strong> to confirm. This permanently deletes your account and signs you out.</p><input value={confirm} onChange={e=>setConfirm(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-lg px-3 mb-2" placeholder="Type DELETE"/><button disabled={confirm!=='DELETE'} onClick={async()=>{ setDelErr(''); const r=await auth.deleteAccount(userId); if(!r.ok){ setDelErr(r.error); return } localStorage.removeItem(`lumen:v2:user:${userId}`); await onDeleted(); location.hash='#/' }} className="h-10 px-4 rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50">Delete account</button>{delErr && <p role="alert" className="text-sm text-rose-700 mt-2">{delErr}</p>}</div></div>
}
