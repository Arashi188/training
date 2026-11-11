import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Clock, Zap, Infinity, Smartphone, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { courses } from '../../data/courses'
import { courseLessonCount, courseMinutes } from '../../lib/readingTime'
import { CourseCover } from '../../components/ui/CourseCover'
import { formatNGN } from '../../lib/format'
import { useTitle } from '../../lib/titles'

function countQuizzes(){ let n=0; courses.forEach(c=>c.chapters.forEach(ch=>ch.lessons.forEach(l=>l.blocks.forEach(b=>{ if(b.type==='quiz') n++ })))); return n }

export function LandingPage() {
  useTitle('Learn deeply, read at your own pace')
  const nav = useNavigate()
  const stats = [
    { label: 'Courses', value: String(courses.length) },
    { label: 'Lessons', value: String(courses.reduce((s,c)=>s+courseLessonCount(c),0)) },
    { label: 'Reading hours', value: (courses.reduce((s,c)=>s+courseMinutes(c),0)/60).toFixed(1) },
    { label: 'Quizzes', value: String(countQuizzes()) },
  ]
  const preview = courses.flatMap(c=>c.chapters.flatMap(ch=>ch.lessons.map(l=>({c,l})))).find(x=>x.l.isPreview)
  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 via-white to-slate-50" />
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-slate-900 leading-[1.05] mb-5">Learn deeply. Read at your own pace.</h1>
            <p className="text-lg text-slate-700 mb-6 max-w-xl">Lumen is a reading-first learning platform with clear lessons, inline knowledge checks, and progress tracking — designed for focus, not distraction.</p>
            <div className="flex flex-wrap gap-3 mb-4">
              <Link to="/courses" className="h-12 px-6 inline-flex items-center rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Browse courses</Link>
              <button onClick={()=> preview && nav(`/learn/${preview.c.slug}/${preview.l.id}`)} className="h-12 px-6 inline-flex items-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium">Try a free lesson</button>
            </div>
            <p className="text-sm text-slate-600">No video. Low data. Lifetime access.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 max-w-lg w-full mx-auto">
            <p className="text-xs uppercase tracking-wide text-indigo-700 font-semibold mb-2">Sample reader</p>
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Hierarchy: Showing What Matters First</h3>
            <p className="text-slate-700 mb-3">Visual hierarchy uses size, weight, and spacing to communicate what readers should notice first.</p>
            <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 mb-3"><p className="font-semibold text-amber-900 text-sm mb-1">Key takeaway</p><p className="text-sm text-amber-950">A small number of consistent emphasis levels makes pages easier to scan.</p></div>
            <MiniQuiz />
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-4">{stats.map(s=> <div key={s.label} className="text-center"><p className="text-2xl font-semibold text-slate-900">{s.value}</p><p className="text-sm text-slate-600">{s.label}</p></div>)}</div></section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-semibold text-slate-900 mb-8 text-center">Why reading-first</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            [BookOpen,'Read at your own pace','Move quickly or slow down — revisit explanations anytime without scrubbing a timeline.'],
            [CheckCircle2,'Knowledge checks after every idea','Inline quizzes with instant feedback and explanations reinforce understanding.'],
            [Clock,'Track progress and streaks','See completion, study time, and streaks so momentum stays visible.'],
            [Zap,'Light on data','No video or audio. Works well on slow connections — a real advantage for learners with limited data.'],
            [Infinity,'Own it forever','Lifetime access to enrolled and purchased courses in your account.'],
            [Smartphone,'Works on any device','A responsive reading experience on mobile, tablet, and desktop.'],
          ].map(([Icon,title,desc]:any)=> <div key={title} className="bg-white border border-slate-200 rounded-xl p-5"><Icon className="text-indigo-600 mb-3"/><h3 className="font-semibold text-slate-900 mb-1">{title}</h3><p className="text-slate-600 text-sm leading-relaxed">{desc}</p></div>)}
        </div>
      </section>

      <section className="bg-slate-900 text-white py-16"><div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8"><h2 className="text-3xl font-semibold mb-2">Try it live</h2><p className="text-slate-300 mb-6">Answer a quick knowledge check — just like inside a Lumen lesson.</p><div className="bg-white text-slate-900 rounded-xl p-5"><MiniQuiz large/></div></div></section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-6"><h2 className="text-3xl font-semibold text-slate-900">Featured courses</h2><Link to="/courses" className="text-indigo-700 hover:underline inline-flex items-center gap-1">View all courses <ArrowRight size={16}/></Link></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{courses.slice(0,4).map(c=> <Link key={c.id} to={`/courses/${c.slug}`} className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-sm transition-shadow"><CourseCover course={c} className="h-32 w-full rounded-none"/><div className="p-4"><p className="text-xs text-slate-500 mb-1">{c.category} · {c.level}</p><h3 className="font-semibold text-slate-900 mb-1 leading-snug">{c.title}</h3><p className="text-sm text-slate-600 mb-2">{courseLessonCount(c)} lessons · {courseMinutes(c)} min</p><p className="font-medium">{c.priceNGN===0?'Free':formatNGN(c.priceNGN)}</p></div></Link>)}</div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
        <h2 className="text-3xl font-semibold text-slate-900 mb-6">Browse by category</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{['Programming','Business','Design','Productivity'].map(cat=>{ const count=courses.filter(c=>c.category===cat).length; return <Link key={cat} to={`/courses?cat=${encodeURIComponent(cat)}`} className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><p className="font-semibold text-slate-900">{cat}</p><p className="text-sm text-slate-600">{count} course{count===1?'':'s'}</p></Link>})}</div>
      </section>

      <section id="how" className="bg-white border-y border-slate-200 py-16"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><h2 className="text-3xl font-semibold text-slate-900 mb-8 text-center">How it works</h2><div className="grid md:grid-cols-3 gap-6">{[['1','Pick a course','Browse by topic and level, preview lessons, and enroll or purchase with confidence.'],['2','Read and test yourself','Work through clear lessons and answer inline knowledge checks with instant feedback.'],['3','Track your progress','Mark lessons complete, build a streak, and earn a certificate at 100%.']].map(([n,t,d])=> <div key={n} className="text-center p-4"><div className="h-12 w-12 rounded-full bg-indigo-600 text-white text-lg font-semibold inline-flex items-center justify-center mb-3">{n}</div><h3 className="font-semibold text-slate-900 mb-1">{t}</h3><p className="text-slate-600 text-sm">{d}</p></div>)}</div></div></section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-semibold text-slate-900 mb-2">Learner stories</h2>
        <p className="text-slate-600 mb-6">Sample testimonials shown for demo purposes.</p>
        <div className="grid md:grid-cols-3 gap-4">{[{name:'Chidinma O.', role:'Frontend learner', quote:'The inline quizzes kept me honest. I could read on my commute and actually remember what I learned.'},{name:'Yusuf A.', role:'Product manager', quote:'I love that it’s all text. No buffering, no noise — just clear lessons I can finish in short sessions.'},{name:'Bisi K.', role:'Small business owner', quote:'Tracking my streak and seeing progress after each lesson made it easy to stay consistent.'}].map(t=> <div key={t.name} className="bg-white border border-slate-200 rounded-xl p-5"><p className="text-slate-700 mb-4">“{t.quote}”</p><p className="font-medium text-slate-900">{t.name}</p><p className="text-sm text-slate-500">{t.role} · <span className="italic">Sample</span></p></div>)}</div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16"><div className="bg-indigo-600 text-white rounded-2xl p-8 md:p-12 text-center"><h2 className="text-3xl font-semibold mb-3">Start learning today</h2><p className="text-indigo-100 mb-6 max-w-2xl mx-auto">Create a free account to save progress, track your streak, and pick up where you left off.</p><div className="flex flex-wrap gap-3 justify-center"><Link to="/signup" className="h-12 px-6 inline-flex items-center rounded-lg bg-white text-indigo-700 font-medium hover:bg-indigo-50">Create free account</Link><Link to="/courses" className="h-12 px-6 inline-flex items-center rounded-lg border border-white/40 hover:bg-white/10 font-medium">Browse courses</Link></div></div></section>
    </div>
  )
}

function MiniQuiz({ large }: { large?: boolean }) {
  const [sel,setSel]=useState<string|null>(null)
  const correct='b'
  return <div className={`rounded-xl ${large?'':'border border-slate-200 bg-white'} p-4`}>
    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 mb-2">Knowledge Check</p>
    <p className="font-medium mb-3">What helps readers identify the most important element first?</p>
    <div className="space-y-2">{[['a','Using the same style for everything'],['b','A clear visual hierarchy'],['c','Removing all spacing']].map(([id,t])=>{ const checked=sel!==null; const isC=id===correct; const isS=id===sel; const cls=!checked? 'border-slate-200 hover:bg-slate-50': isC?'border-emerald-300 bg-emerald-50': isS?'border-rose-300 bg-rose-50':'border-slate-200'; return <button key={id} onClick={()=>setSel(id)} disabled={checked} className={`w-full text-left p-3 rounded-lg border text-sm ${cls}`}>{t}{checked && isC?' — Correct': checked && isS && !isC?' — Not quite':''}</button>})}</div>
    {sel && <div className="mt-3 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3"><strong>Explanation:</strong> Visual hierarchy uses contrast in size, weight, and spacing to signal what matters most.</div>}
  </div>
}
