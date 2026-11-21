import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { Search, X, Clock, BookOpen } from 'lucide-react'
import { formatNGN } from '../../lib/format'
import { courseLessonCount, courseMinutes } from '../../lib/readingTime'
import { useLmsStore } from '../../store/useLmsStore'
import { CourseCover } from '../../components/ui/CourseCover'
import { useTitle } from '../../lib/titles'
import { useAuth } from '../../lib/auth/useAuth'
import { usePublicCourseCatalog } from '../../lib/courses/useCourseCatalog'
import type { Course } from '../../types'
import { supabaseConfigured } from '../../lib/supabase/client'
import { enrollFreeCourse } from '../../lib/api/portal'

export function CatalogPage() {
  useTitle('Courses')
  // Public catalogue: server-backed when available (published only), with static/local fallback.
  const { courses: rawCourses, isLoading: coursesLoading, isError, error, refetch, fallbackAllowed } = usePublicCourseCatalog() as any
  const courses = (rawCourses || []) as Course[]
  const categories = useMemo(() => ['All', ...Array.from(new Set(courses.map((c)=>c.category)))] as const, [courses])
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(q)
  const [uiLoading, setUiLoading] = useState(true)
  const { openCart } = (useOutletContext() as any) || { openCart: ()=>{} }
  const purchases = useLmsStore(s=>s.purchases)
  const enrollments = useLmsStore(s=>s.enrollments)
  const progress = useLmsStore(s=>s.progress)
  const addToCart = useLmsStore(s=>s.addToCart)
  const enrollFree = useLmsStore(s=>s.enrollFree)
  const refreshEntitlements = useLmsStore(s=>s.refreshEntitlements)
  const pushToast = useLmsStore(s=>s.pushToast)
  const { user } = useAuth()
  const nav = useNavigate()
  useEffect(()=>{ const t=setTimeout(()=>setUiLoading(false), 300); return ()=>clearTimeout(t) },[])
  const loading = uiLoading || (coursesLoading && !(courses && courses.length))
  const showLoadError = !!isError && !fallbackAllowed
  useEffect(()=>{ const t=setTimeout(()=>setDebounced(q), 300); return ()=>clearTimeout(t)},[q])
  const cat = params.get('cat') ?? 'All'
  const level = params.get('level') ?? 'All'
  const price = params.get('price') ?? 'All'
  const sort = params.get('sort') ?? 'Popular'
  const update = (k:string,v:string)=>{ const n=new URLSearchParams(params); if(!v||v==='All'||(k==='sort'&&v==='Popular')||(k==='q'&&v==='')) n.delete(k); else n.set(k,v); setParams(n,{replace:true}) }
  useEffect(()=>{ const n=new URLSearchParams(params); if(debounced) n.set('q',debounced); else n.delete('q'); setParams(n,{replace:true}) },[debounced]) // eslint-disable-line

  const list = useMemo(()=>{
    let res = courses.filter((c: Course)=>{
      const hay = `${c.title} ${c.subtitle} ${c.instructor} ${c.tags.join(' ')}`.toLowerCase()
      if(debounced && !hay.includes(debounced.toLowerCase())) return false
      if(cat!=='All' && c.category!==cat) return false
      if(level!=='All' && c.level!==level) return false
      if(price==='Free' && c.priceNGN!==0) return false
      if(price==='Paid' && c.priceNGN===0) return false
      return true
    })
    res = [...res].sort((a: Course,b: Course)=>{
      if(sort==='Newest') return String(b.createdAt).localeCompare(String(a.createdAt))
      if(sort==='Price low→high') return a.priceNGN-b.priceNGN
      if(sort==='Price high→low') return b.priceNGN-a.priceNGN
      return (b.popularity || 0)-(a.popularity || 0)
    })
    return res
  },[courses,debounced,cat,level,price,sort])

  const clearAll=()=>{ setQ(''); setParams({}, {replace:true}) }
  const chips = [
    cat!=='All' && {k:'cat', label:`Category: ${cat}`},
    level!=='All' && {k:'level', label:`Level: ${level}`},
    price!=='All' && {k:'price', label:`Price: ${price}`},
    sort!=='Popular' && {k:'sort', label:`Sort: ${sort}`},
    debounced && {k:'q', label:`Search: ${debounced}`},
  ].filter(Boolean) as {k:string,label:string}[]

  if (showLoadError) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6"><h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">Course catalog</h1><p className="text-slate-600">Explore reading-first courses. No video, no audio — just focused learning.</p></div>
        <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Could not load courses</h2>
          <p className="text-slate-600 mb-4">{(error as any)?.message || 'We could not load the course catalog from the server. Please try again.'}</p>
          <button onClick={() => refetch?.()} className="h-10 px-4 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Retry</button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6"><h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">Course catalog</h1><p className="text-slate-600">Explore reading-first courses. No video, no audio — just focused learning.</p></div>
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Search courses" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by title, instructor, or tag" className="w-full h-11 pl-10 pr-10 border border-slate-300 rounded-lg" />
            {q && <button onClick={()=>setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-slate-100" aria-label="Clear search"><X size={16}/></button>}
          </div>
          <div className="flex gap-2 flex-wrap">
            <label className="text-sm text-slate-700 flex flex-col"><span className="mb-1 font-medium">Level</span><select value={level} onChange={e=>update('level',e.target.value)} className="h-11 border border-slate-300 rounded-lg px-3">{['All','Beginner','Intermediate','Advanced'].map(l=><option key={l} value={l}>{l}</option>)}</select></label>
            <label className="text-sm text-slate-700 flex flex-col"><span className="mb-1 font-medium">Price</span><select value={price} onChange={e=>update('price',e.target.value)} className="h-11 border border-slate-300 rounded-lg px-3">{['All','Free','Paid'].map(l=><option key={l} value={l}>{l}</option>)}</select></label>
            <label className="text-sm text-slate-700 flex flex-col"><span className="mb-1 font-medium">Sort by</span><select value={sort} onChange={e=>update('sort',e.target.value)} className="h-11 border border-slate-300 rounded-lg px-3">{['Popular','Newest','Price low→high','Price high→low'].map(l=><option key={l} value={l}>{l}</option>)}</select></label>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">{categories.map((c: string)=> <button key={c} onClick={()=>update('cat',c)} className={`px-3 h-9 rounded-full text-sm border ${cat===c?'bg-indigo-600 text-white border-indigo-600':'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>{c}</button>)}</div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"><span>{list.length} result{list.length===1?'':'s'}</span>{chips.length>0 && <button onClick={clearAll} className="text-indigo-700 hover:underline">Clear filters</button>}</div>
        {chips.length>0 && <div className="flex flex-wrap gap-2">{chips.map((ch: {k:string;label:string})=> <button key={ch.k} onClick={()=>{ if(ch.k==='q') setQ(''); else update(ch.k,'All') }} className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 text-slate-700 text-xs">{ch.label} <X size={12}/></button>)}</div>}
      </div>

      {loading ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{Array.from({length:8}).map((_,i)=><div key={i} className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse"><div className="h-28 bg-slate-200 rounded-t-xl"/><div className="p-4 space-y-2"><div className="h-4 w-20 bg-slate-200 rounded"/><div className="h-5 w-3/4 bg-slate-200 rounded"/></div></div>)}</div>
      : list.length===0 ? <div className="bg-white border border-slate-200 rounded-xl p-10 text-center"><h2 className="text-lg font-semibold mb-2">No courses match your filters</h2><p className="text-slate-600 mb-4">Try adjusting your search or clearing filters.</p><button onClick={clearAll} className="h-10 px-4 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Clear filters</button></div>
      : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{list.map((c: Course)=>{
          const purchased = purchases.includes(c.id)
          const enrolled = enrollments.includes(c.id)
          const entitled = purchased || enrolled
          const totalL = courseLessonCount(c)
          const done = (progress[c.id]?.completedLessonIds ?? []).length
          const pct = totalL? Math.round((done/totalL)*100):0
          const initials = String(c.instructor || '').split(' ').map((p: string)=>p[0]).filter(Boolean).slice(0,2).join('') || 'C'
          const primary = () => {
            if (entitled) return <Link to={`/courses/${c.slug}`} className="h-10 px-3 inline-flex items-center justify-center rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700">{done>0?'Continue':'Start'}</Link>
            if (c.priceNGN===0) {
              if (!user) return <Link to={`/signup?next=${encodeURIComponent(`/courses/${c.slug}`)}`} className="h-10 px-3 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-700">Free · Start free</Link>
              return <button onClick={async ()=>{ try { if (supabaseConfigured) { await enrollFreeCourse(c.id); await refreshEntitlements() } else { enrollFree(c.id, { id:`FREE-${Date.now().toString(36).toUpperCase()}`, date:new Date().toISOString(), items:[{courseId:c.id,title:c.title,priceNGN:0}], subtotal:0, discount:0, total:0, customer:{name:user.name,email:user.email}, method:'Card' }) } pushToast('Enrolled — you can start learning','success'); nav(`/learn/${c.slug}/${c.chapters[0].lessons[0].id}`) } catch(e:any){ pushToast(e?.message || 'Could not enroll. Please try again.','error') } }} className="h-10 px-3 rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-700">Enroll free</button>
            }
            return <button onClick={()=>{ addToCart(c.id); pushToast('Added to cart','success'); openCart() }} className="h-10 px-3 rounded-lg bg-slate-900 text-white text-sm hover:bg-slate-800">Add to cart</button>
          }
          return <div key={c.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:shadow-sm transition-shadow">
            <Link to={`/courses/${c.slug}`}><CourseCover course={c} className="h-32 w-full rounded-none"/></Link>
            <div className="p-4 flex flex-col flex-1">
              <div className="flex items-center justify-between gap-2 mb-2"><span className="text-xs font-medium px-2 py-1 rounded-full bg-slate-100 text-slate-700">{c.category}</span>
                {purchased ? <span className="text-xs font-medium px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">Owned</span> : enrolled ? <span className="text-xs font-medium px-2 py-1 rounded-full bg-sky-50 text-sky-700">Enrolled</span> : c.priceNGN===0 ? <span className="text-xs font-medium px-2 py-1 rounded-full bg-sky-50 text-sky-700">Free</span> : null}
              </div>
              <Link to={`/courses/${c.slug}`} className="font-semibold text-slate-900 hover:text-indigo-700 leading-snug mb-1">{c.title}</Link>
              <p className="text-sm text-slate-600 mb-2 line-clamp-2">{c.subtitle}</p>
              <div className="flex items-center gap-2 text-xs text-slate-600 mb-2"><span className="h-6 w-6 rounded-full bg-indigo-100 text-indigo-700 inline-flex items-center justify-center font-semibold">{initials}</span><span>{c.instructor}</span></div>
              <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1 mb-3"><span>{c.level}</span><span className="inline-flex items-center gap-1"><BookOpen size={13}/>{totalL} lessons</span><span className="inline-flex items-center gap-1"><Clock size={13}/>{courseMinutes(c)} min</span></div>
              {entitled && pct>0 && <div className="mb-3"><div className="flex justify-between text-xs text-slate-600 mb-1"><span>Progress</span><span>{pct}%</span></div><div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-indigo-600" style={{width:`${pct}%`}}/></div></div>}
              <div className="mt-auto pt-2 flex items-center justify-between gap-2"><span className="font-semibold text-slate-900">{c.priceNGN===0?'Free':formatNGN(c.priceNGN)}</span>{primary()}</div>
            </div>
          </div>
        })}</div>}
    </div>
  )
}
