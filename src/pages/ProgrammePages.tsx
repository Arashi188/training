import { Link } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { OfficialNotice } from '../components/OfficialNotice'
// section headers not required on this page
import { courses } from '../data/courses'
import { CourseCover } from '../components/ui/CourseCover'

const levels: any = {
  'certificate-diploma': { title: 'Certificate & Diploma', items: [
    { name:'Certificate', semesters:'2 semesters', mode:'Online/On-campus', schedule:'Online Wed & Thu · On-campus Fri & Sat', who:'Learners seeking foundations for ministry and service.', areas:'Foundations in theology, ministry, and chaplaincy.' },
    { name:'Diploma', semesters:'4 semesters', mode:'Online/On-campus', schedule:'Online Wed & Thu · On-campus Fri & Sat', who:'Learners building deeper preparation for ministry and chaplaincy contexts.', areas:'Theology, chaplaincy, biblical studies, pastoral care, interfaith studies.' },
  ]},
  bachelor: { title: 'Bachelor Programmes', items: [
    { name:'Bachelor', semesters:'6 semesters', mode:'Online/On-campus', schedule:'Online Wed & Thu · On-campus Fri & Sat', who:'Students pursuing undergraduate theological and chaplaincy formation.', areas:'Theology, religious education, chaplaincy studies.' },
  ]},
  graduate: { title: 'Graduate Programmes', items: [
    { name:'Master', semesters:'4 semesters', mode:'100% online', schedule:'Online Wed & Thu (distance and working students)', who:'Graduates seeking advanced study and leadership preparation.', areas:'Advanced theology, Christian leadership, counseling.' },
    { name:'PhD', semesters:'Minimum 4 semesters', mode:'100% online', schedule:'Online Wed & Thu (distance and working students)', who:'Researchers pursuing advanced theological and chaplaincy scholarship.', areas:'Theological research, chaplaincy, AI education, conflict resolution, systematic theology, comparative religion.' },
  ], specs:['Old Testament/Hebrew Bible','New Testament/Greek Scripture','Systematic Theology','Practical Theology','African Religions','Church History','Missiology','Christian Education','Christian Leadership','AI Education','International Conflict Resolution','Islamic AI Education','Comparative Religion & Interfaith Dialogue','Christian Entrepreneurship'] },
  professional: { title: 'Professional Programmes', items: [
    { name:'Professional Programmes', semesters:'Short-term, skill-focused', mode:'Online/On-campus', schedule:'Flexible by offering', who:'Practitioners seeking focused skills for ministry and service.', areas:'Skill-focused professional learning aligned with ministry and chaplaincy practice.' },
  ]},
}

export function ProgrammesPage(){
  useTitle('Programmes')
  return <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10"><h1 className="font-display text-4xl font-semibold mb-2">Programmes</h1><p className="text-slate-600 mb-8">Explore programme levels and pathways at CCTSRC.</p>
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">{Object.entries(levels).map(([k,v]:any)=> <Link key={k} to={`/programmes/${k}`} className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><h2 className="font-semibold text-lg">{v.title}</h2><p className="text-sm text-slate-600 mt-1">Learn more →</p></Link>)}</div>
    <OfficialNotice />
  </div>
}

export function ProgrammeLevelPage({ level }: { level: string }){
  const data = levels[level]
  useTitle(data?.title || 'Programme')
  if(!data) return <div className="mx-auto max-w-7xl px-4 py-10">Not found</div>
  return <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
    <p className="text-sm text-slate-500 mb-2"><Link to="/programmes" className="hover:underline">Programmes</Link> / {data.title}</p>
    <h1 className="font-display text-4xl font-semibold mb-6">{data.title}</h1>
    <div className="grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-6">
        {data.items.map((it:any)=> <section key={it.name} className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap gap-2 mb-3 text-sm"><span className="px-2 py-1 rounded-full bg-slate-100">{it.semesters}</span><span className="px-2 py-1 rounded-full bg-slate-100">{it.mode}</span></div>
          <h2 className="text-2xl font-semibold mb-2">{it.name}</h2>
          <p className="text-slate-700 mb-3"><strong>Schedule:</strong> {it.schedule}</p>
          <p className="text-slate-700 mb-3"><strong>Who it's for:</strong> {it.who}</p>
          <p className="text-slate-700 mb-3"><strong>Indicative areas of study:</strong> {it.areas}</p>
          <p className="text-slate-700"><strong>Fees:</strong> contact Admissions</p>
        </section>)}
        {data.specs && <section className="bg-white border border-slate-200 rounded-xl p-6"><h2 className="text-xl font-semibold mb-3">Master/PhD specializations</h2><ul className="list-disc pl-6 text-slate-700 columns-1 sm:columns-2">{data.specs.map((s:string)=><li key={s}>{s}</li>)}</ul></section>}
        <OfficialNotice />
        <section><h2 className="text-xl font-semibold mb-3">Related short courses</h2><div className="grid sm:grid-cols-2 gap-3">{courses.slice(0,2).map(c=> <Link key={c.id} to={`/courses/${c.slug}`} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex"><CourseCover course={c} className="w-28 h-auto rounded-none"/><div className="p-3"><p className="font-medium text-sm">{c.title}</p><p className="text-xs text-slate-600">{c.category}</p></div></Link>)}</div></section>
      </div>
      <aside><div className="sticky top-24 bg-white border border-slate-200 rounded-xl p-5 space-y-3"><h3 className="font-semibold">Ready to apply?</h3><p className="text-sm text-slate-600">Submit an application and our admissions team will guide you on next steps.</p><Link to="/admissions/apply" className="block h-11 rounded-lg bg-[#0b2a4a] text-white text-center leading-[2.75rem] font-medium">Apply now</Link><Link to="/contact" className="block text-sm text-indigo-700 underline text-center">Contact Admissions</Link></div></aside>
    </div>
  </div>
}
