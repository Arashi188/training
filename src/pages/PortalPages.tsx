import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { useLmsStore } from '../store/useLmsStore'
import { useAuth } from '../lib/auth/useAuth'
import { brand } from '../config/brand'
import { courses } from '../data/courses'
import { courseLessonCount } from '../lib/readingTime'

export function PortalPage(){
  useTitle('Student Portal')
  const { user } = useAuth()
  const progress = useLmsStore(s=>s.progress)
  const purchases = useLmsStore(s=>s.purchases)
  const enrollments = useLmsStore(s=>s.enrollments)
  const prefs = useLmsStore(s=>s.preferences) as any
  const orders = useLmsStore(s=>s.orders)
  const [tab,setTab]=useState('Overview')
  const portal = prefs.portal
  const tabs = ['Overview','My learning','Grades & GPA','Attendance','Timetable','Results & downloads','Announcements','Orders','Profile']
  return <div>
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6"><div><p className="text-sm text-slate-500">Student Portal</p><h1 className="font-display text-3xl font-semibold text-slate-900">Welcome{user?`, ${user.name.split(' ')[0]}`:''}</h1>{portal?.sample && <p className="text-sm text-amber-700 bg-amber-50 inline-block px-2 py-1 rounded mt-1">Sample data (demo)</p>}</div><Link to="/courses" className="h-10 px-4 inline-flex items-center rounded-lg bg-[#0b2a4a] text-white">Browse short courses</Link></div>
    <div className="flex flex-col lg:flex-row gap-6">
      <aside className="lg:w-56 shrink-0"><nav className="bg-white border border-slate-200 rounded-xl p-2 flex lg:flex-col gap-1 overflow-auto">{tabs.map(t=> <button key={t} onClick={()=>setTab(t)} className={`text-left px-3 py-2 rounded-lg text-sm whitespace-nowrap ${tab===t?'bg-[#0b2a4a] text-white':'hover:bg-slate-50 text-slate-700'}`}>{t}</button>)}</nav></aside>
      <section className="flex-1 min-w-0">
        {tab==='Overview' && <Overview portal={portal} progress={progress} purchases={purchases} enrollments={enrollments} />}
        {tab==='My learning' && <MyLearning progress={progress} purchases={purchases} enrollments={enrollments} />}
        {tab==='Grades & GPA' && <Grades portal={portal} />}
        {tab==='Attendance' && <Attendance portal={portal} />}
        {tab==='Timetable' && <Timetable />}
        {tab==='Results & downloads' && <Results portal={portal} user={user} />}
        {tab==='Announcements' && <Announcements portal={portal} />}
        {tab==='Orders' && <Orders orders={orders} />}
        {tab==='Profile' && <Profile user={user} />}
      </section>
    </div>
  </div>
}

function Overview({ portal, progress, purchases, enrollments }: any){
  const mine = courses.filter(c=>purchases.includes(c.id)||enrollments.includes(c.id))
  const inProg = mine.map(c=>{ const total=courseLessonCount(c); const done=(progress[c.id]?.completedLessonIds||[]).length; const flat=c.chapters.flatMap((ch:any)=>ch.lessons); const next=flat.find((l:any)=>!(progress[c.id]?.completedLessonIds||[]).includes(l.id))||flat[0]; return {c,done,total,pct: total?Math.round((done/total)*100):0,next} }).filter(x=>x.pct<100)[0]
  const unread=(portal?.announcements||[]).filter((a:any)=>!a.read).length
  return <div className="space-y-4">
    <div className="grid sm:grid-cols-3 gap-3"><Card title="Programme" value={portal?.programme||'Not set (sample)'} /><Card title="Announcements" value={`${unread} unread`} /><Card title="Short courses" value={`${mine.length} in learning`} /></div>
    {inProg && <div className="bg-[#0b2a4a] text-white rounded-xl p-5 flex flex-col sm:flex-row justify-between gap-3"><div><p className="text-slate-200 text-sm">Continue learning</p><h2 className="text-xl font-semibold">{inProg.c.title}</h2><p className="text-slate-200 text-sm">Next: {inProg.next.title} · {inProg.pct}%</p></div><Link to={`/learn/${inProg.c.slug}/${inProg.next.id}`} className="h-11 px-5 inline-flex items-center justify-center rounded-lg bg-[#d4a017] text-[#0b2a4a] font-semibold">Resume</Link></div>}
    <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-2">Latest announcements</h2>{(portal?.announcements||[]).slice(0,2).map((a:any)=> <div key={a.id} className="py-2 border-t border-slate-100 first:border-0"><p className="font-medium">{a.title}</p><p className="text-sm text-slate-600">{a.body}</p></div>) || <p className="text-slate-600">No announcements.</p>}</div>
  </div>
}
function MyLearning({ progress, purchases, enrollments }: any){
  const mine = courses.filter(c=>purchases.includes(c.id)||enrollments.includes(c.id)).map(c=>{ const total=courseLessonCount(c); const done=(progress[c.id]?.completedLessonIds||[]).length; const flat=c.chapters.flatMap((ch:any)=>ch.lessons); const next=flat.find((l:any)=>!(progress[c.id]?.completedLessonIds||[]).includes(l.id))||flat[0]; return {c,pct: total?Math.round((done/total)*100):0,next} })
  return <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">My learning</h2>{mine.length===0?<p className="text-slate-600">No enrolled short courses yet. <Link to="/courses" className="text-indigo-700 underline">Browse short courses</Link></p>:<div className="space-y-3">{mine.map(({c,pct,next}:any)=> <div key={c.id} className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><p className="font-medium">{c.title}</p><p className="text-sm text-slate-600">{pct}% complete</p></div><Link to={`/learn/${c.slug}/${next.id}`} className="h-10 px-4 inline-flex items-center rounded-lg bg-[#0b2a4a] text-white">Open</Link></div>)}</div>}</div>
}
function Grades({ portal }: any){
  const rows = portal?.courses || []
  const scale: Record<string, number> = brand.gradingScale.scale
  const gpa = useMemo(()=>{ let pts=0, units=0; rows.forEach((r:any)=>{ const gp=scale[r.grade]??0; pts+=gp*r.units; units+=r.units }); return units? (pts/units).toFixed(2):'0.00' },[rows])
  return <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-1">Grades & GPA</h2>{portal?.sample && <p className="text-xs text-amber-700 mb-3">Sample data (demo) · GPA scale {brand.gradingScale.type} (A 80–100 = 4.0, per prospectus §3.12)</p>}
    <div className="overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b"><th className="py-2">Code</th><th>Course</th><th>Units</th><th>Score</th><th>Grade</th></tr></thead><tbody>{rows.map((r:any)=><tr key={r.code} className="border-b border-slate-100"><td className="py-2">{r.code}</td><td>{r.title}</td><td>{r.units}</td><td>{r.score}</td><td className="font-medium">{r.grade}</td></tr>)}</tbody></table></div>
    <p className="mt-4 font-semibold">Computed GPA: {gpa} / {brand.gradingScale.type}</p>
  </div>
}
function Attendance({ portal }: any){
  const rows = portal?.attendance || []
  const days = Array.from({length:30},(_,i)=>i+1)
  return <div className="space-y-4"><div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">Attendance by course</h2>{portal?.sample && <p className="text-xs text-amber-700 mb-2">Sample data (demo)</p>}<div className="space-y-3">{rows.map((r:any)=> <div key={r.code}><div className="flex justify-between text-sm mb-1"><span>{r.code}</span><span>{r.percent}%</span></div><div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-600" style={{width:`${r.percent}%`}}/></div></div>)}</div></div>
  <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">Month view (sample)</h2><div className="grid grid-cols-7 gap-2 text-xs">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=> <div key={d} className="font-medium text-slate-500 text-center">{d}</div>)}{days.map(d=> <div key={d} className={`h-10 rounded-lg border flex items-center justify-center ${[4,5,6,7,11,12,13,14].includes(d)?'bg-emerald-50 border-emerald-200':'border-slate-200'}`}>{d}</div>)}</div><p className="text-xs text-slate-500 mt-2">Highlighted days indicate sample attendance/activity.</p></div></div>
}
function Timetable(){
  // Days/times are not fixed in the prospectus — exact dates are published annually
  // on Eskooly and in the Academic Catalog (Prospectus §3.2).
  const rows=[{day:'Live class session',mode:'Zoom (synchronous)',time:'As scheduled for your programme',note:'Distance and working students; video on required'},{day:'On-campus session',mode:'Campus',time:'As scheduled for your programme',note:'Residential students; lectures, practicum, spiritual formation'},{day:'Campus/Online intensive',mode:'Hybrid',time:'January, June & August (3–5 days)',note:'Lectures, exams, community worship/dialogue, networking'},{day:'Eskooly check-in',mode:'LMS',time:'At least every 48 hours',note:'Course materials, assignments, quizzes, grades'}]
  return <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">Weekly rhythm</h2><div className="grid sm:grid-cols-2 gap-3">{rows.map(r=> <div key={r.day} className="border border-slate-200 rounded-xl p-4"><p className="font-medium">{r.day} <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 ml-1">{r.mode}</span></p><p className="text-sm text-slate-700">{r.time}</p><p className="text-sm text-slate-600">{r.note}</p></div>)}</div><p className="text-xs text-slate-500 mt-3">Exact dates are published annually on Eskooly and in the Academic Catalog.</p></div>
}
function Results({ portal, user }: any){
  const rows = portal?.courses || []
  const scale: Record<string, number> = brand.gradingScale.scale
  let pts=0, units=0; rows.forEach((r:any)=>{ const gp=scale[r.grade]??0; pts+=gp*r.units; units+=r.units }); const gpa = units? (pts/units).toFixed(2):'0.00'
  return <div className="space-y-4"><div className="bg-white border border-slate-200 rounded-xl p-6 print:shadow-none"><div className="flex justify-between items-start mb-4"><div><h2 className="text-xl font-semibold">Statement of Result</h2><p className="text-slate-600">{brand.shortName} · Sample data (demo)</p></div><span className="text-xs px-2 py-1 bg-slate-100 rounded">Demo</span></div><p className="text-sm mb-1"><strong>Student:</strong> {user?.name}</p><p className="text-sm mb-4"><strong>Programme:</strong> {portal?.programme || 'Bachelor of Theology (Year 1)'}</p>
    <table className="w-full text-sm mb-4"><thead><tr className="border-b text-left"><th className="py-2">Code</th><th>Course</th><th>Units</th><th>Grade</th></tr></thead><tbody>{rows.map((r:any)=><tr key={r.code} className="border-b border-slate-100"><td className="py-2">{r.code}</td><td>{r.title}</td><td>{r.units}</td><td>{r.grade}</td></tr>)}</tbody></table>
    <p className="font-semibold">GPA: {gpa} / {brand.gradingScale.type}</p><p className="text-xs text-slate-500 mt-2">This is a sample statement for demonstration only.</p>
  </div><div className="flex gap-2 print:hidden"><button onClick={()=>window.print()} className="h-10 px-4 rounded-lg bg-[#0b2a4a] text-white">Print statement</button><button onClick={()=>window.print()} className="h-10 px-4 rounded-lg border border-slate-300">Print timetable</button></div></div>
}
function Announcements({ portal }: any){
  const [items,setItems]=useState(portal?.announcements||[])
  const mark=(id:string)=>setItems((arr:any[])=>arr.map(a=>a.id===id?{...a,read:true}:a))
  return <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">Announcements</h2>{portal?.sample && <p className="text-xs text-amber-700 mb-2">Sample data (demo)</p>}<div className="space-y-2">{items.map((a:any)=> <button key={a.id} onClick={()=>mark(a.id)} className={`w-full text-left border rounded-xl p-4 ${a.read?'border-slate-200':'border-indigo-200 bg-indigo-50/40'}`}><div className="flex justify-between gap-2"><p className="font-medium">{a.title}</p><span className="text-xs text-slate-500">{a.read?'Read':'Unread'}</span></div><p className="text-sm text-slate-600 mt-1">{a.body}</p></button>)}</div></div>
}
function Orders({ orders }: any){
  return <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">Orders</h2>{(!orders||orders.length===0)?<p className="text-slate-600">No orders yet.</p>:<div className="space-y-2">{orders.map((o:any)=> <Link key={o.id} to={`/orders/${o.id}`} className="block border border-slate-200 rounded-lg p-3 hover:bg-slate-50"><p className="font-medium">{o.id}</p><p className="text-sm text-slate-600">{o.items.map((i:any)=>i.title).join(', ')}</p></Link>)}</div>}</div>
}
function Profile({ user }: any){ return <div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-3">Profile</h2><p className="text-slate-700 mb-2"><strong>Name:</strong> {user?.name}</p><p className="text-slate-700 mb-4"><strong>Email:</strong> {user?.email}</p><Link to="/account" className="h-10 px-4 inline-flex items-center rounded-lg border border-slate-300">Manage account settings</Link></div> }
function Card({title,value}:{title:string,value:string}){ return <div className="bg-white border border-slate-200 rounded-xl p-4"><p className="text-sm text-slate-600">{title}</p><p className="font-semibold text-slate-900 mt-1">{value}</p></div> }
