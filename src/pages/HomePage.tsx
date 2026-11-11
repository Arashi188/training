import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Check, ChevronRight, GraduationCap, Landmark, MapPin, Scale, Shield, Sparkles, Stethoscope, School, Briefcase, Users, Globe2, HeartHandshake, Clock, Monitor, BadgeCheck } from 'lucide-react'
import { brand, officialNotice } from '../config/brand'
import { courses } from '../data/courses'
import { courseLessonCount, courseMinutes } from '../lib/readingTime'
import { formatNGN } from '../lib/format'
import { PhotoSlot } from '../components/ui/PhotoSlot'
import { SectionHeader } from '../components/ui/SectionHeader'
import { StatusBadge } from '../components/ui/StatusBadge'
import { CourseCover } from '../components/ui/CourseCover'
import { StatBand } from '../components/home/StatBand'
import { WeekStrip } from '../components/home/WeekStrip'
import { ProgrammeTabs, type ProgrammeInfo } from '../components/home/ProgrammeTabs'
import { NewsCard, type HomeNewsItem } from '../components/home/NewsCard'
import { FaqAccordion } from '../components/home/FaqAccordion'
import { CtaBand } from '../components/home/CtaBand'
import { useTitle } from '../lib/titles'

const demoMode = String(import.meta.env.VITE_DEMO_MODE ?? '').toLowerCase() === 'true'

export default function HomePage() {
  useTitle('Home')
  const nav = useNavigate()
  const preview = useMemo(() => courses.flatMap(c => c.chapters.flatMap(ch => ch.lessons.map(l => ({ c, l })))).find(x => x.l.isPreview), [])

  const departments = ['Biblical Studies','Theological Studies','Religious Studies','Church History','Mission Studies','Pastoral Studies','Christian Education','Islamic Education','African/Yoruba Traditional Education','Comparative Studies']
  const specializations = ['Biblical Studies','Pastoral Ministry','Church Administration','Chaplaincy','Christian Education','Mission & Evangelism','Religious Studies','Islamic Studies','African Traditional Religion Studies','Comparative Religion','Theology & Ethics','Counselling Foundations','Research in Theology','Interfaith Leadership']
  const stats = [
    { value: '5 + Professional', label: 'Levels of study', note: 'Certificate to PhD' },
    { value: String(departments.length), label: 'Departments', note: 'Focused areas of study' },
    { value: String(specializations.length), label: 'Specializations', note: 'Across programmes' },
    { value: 'Online + On-campus', label: 'Delivery', note: 'Flexible learning modes' },
    { value: String(courses.length), label: 'Short courses', note: 'Reading-first, self-paced' },
  ]

  const programmeItems: ProgrammeInfo[] = [
    { key: 'certificate', label: 'Certificate', semesters: '1 year (2 semesters)', mode: 'Fully residential or fully distance', forWhom: 'Learners seeking a strong foundation in theology, ministry, or chaplaincy studies.', points: ['Foundational biblical and theological concepts', 'Introduction to ministry practice and service', 'Study skills for faith and scholarship', 'Pathway into further study'], to: '/programmes/certificate-diploma' },
    { key: 'diploma', label: 'Diploma', semesters: '2.5 years (5 semesters)', mode: '70% campus · 30% distance', forWhom: 'Those ready to deepen knowledge and prepare for practical leadership and service roles.', points: ['Core theological and pastoral studies', 'Applied ministry and chaplaincy foundations', 'Research and communication skills', 'Preparation for advanced pathways'], to: '/programmes/certificate-diploma' },
    { key: 'bachelor', label: 'Bachelor', semesters: '3–4 years', mode: '60% campus · 40% distance', forWhom: 'Students pursuing comprehensive academic and spiritual formation for ministry and leadership.', points: ['Broad study across theology and related disciplines', 'Critical thinking, research, and writing', 'Practical formation and supervised learning', 'Preparation for service or graduate study'], to: '/programmes/bachelor' },
    { key: 'master', label: 'Master', semesters: '2 years (4–6 semesters)', mode: '50% campus · 50% distance', forWhom: 'Graduates and practitioners seeking advanced, research-informed expertise.', points: ['Advanced theological and ministerial inquiry', 'Specialized study aligned to your focus', 'Research methods and scholarly writing', 'Thesis or capstone project'], to: '/programmes/graduate' },
    { key: 'phd', label: 'PhD', semesters: '3 years (6 semesters)', mode: '40% campus · 60% distance', forWhom: 'Scholars committed to original research and contribution to knowledge and practice.', points: ['Coursework plus supervised dissertation', 'Advanced theory and methodology', 'Original contribution in your area', 'Preparation for scholarship and leadership'], to: '/programmes/graduate' },
    { key: 'professional', label: 'Professional', semesters: '4 years (8 semesters)', mode: 'Degree + online certificate', forWhom: 'Learners combining a theology degree with an externally accredited professional certificate.', points: ['Full theology degree curriculum', 'La Plage Meta Verse professional certificate', 'PMP, HRM, HSE, MIS or EM specialisations', 'Two credentials on completion'], to: '/programmes/professional' },
  ]

  const news: HomeNewsItem[] = [
    { title: 'Admissions open for upcoming programmes', to: '/news/admissions-open', date: '2026', category: 'Admissions', excerpt: 'Applications are welcome for Certificate, Diploma, Bachelor, Master, and PhD pathways. Review requirements and begin your application online.', is_sample: true },
    { title: 'First-semester examination timetables published', to: '/news/exam-timetables', date: '2026', category: 'Academics', excerpt: 'Students can view schedules and prepare with guidance from their departments. Check the portal and announcements for details.', is_sample: true },
    { title: 'New short courses available', to: '/news/new-short-courses', date: '2026', category: 'Short courses', excerpt: 'Explore reading-first short courses designed for focused, self-paced learning with built-in knowledge checks and progress tracking.', is_sample: true },
  ]

  const faqs = [
    { q: 'Is CCTSRC accredited?', a: 'CCTSRC is accredited by IAATI (International Accrediting Association of Theological Institutions). Registration with the NUC, recognition by ACTS, and chaplaincy programme certification by the Nigerian Chaplaincy Council are in progress. Credentials are institutional — transferability is subject to the receiving institution\'s policies. Please review the Official Notice.' },
    { q: 'Is it recognized by the Federal Government?', a: 'CCTSRC is registered with the Corporate Affairs Commission (CAC) under CAMA as a non-profit interfaith educational institution. National accreditation (NUC) is in progress; see the Official Notice for the nature of qualifications awarded.' },
    { q: 'Is it affiliated with any university?', a: 'CCTSRC is affiliated with Triumphant Christian University of America (TCUA), USA, and partnered with La Plage Meta Verse, Abuja (professional certificates).' },
    { q: 'Is the certificate recognized in academic institutions?', a: 'Recognition varies by institution. CCTSRC credentials are institutional and transferability is not guaranteed — confirm with the institution you intend to transfer to, and review the Official Notice.' },
    { q: 'Which denominations accept it?', a: 'CCTSRC admits students of any religion or none — no doctrinal or religious test is required for admission to any programme.' },
    { q: 'What does it cost?', a: 'Tuition is fully subsidised; students pay only maintenance and service fees (registration, handouts, library, portal, ID). Five scholarships cover 25%–100% of maintenance fees. See the Fees page for the full schedule.' },
  ]

  const [level, setLevel] = useState('certificate-diploma')
  const [mode, setMode] = useState('any')

  return (
    <div className="overflow-x-hidden">
      {/* Hero */}
      <section className="relative bg-[#0b2a4a] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,160,23,0.22),transparent_50%)]" />
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '28px 28px' }} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-28 lg:pt-20 lg:pb-36">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 motion-safe:animate-[fadeIn_.5s_ease-out]">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm mb-5">
                <span className="relative flex h-2.5 w-2.5"><span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d4a017] opacity-75" /><span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#d4a017]" /></span>
                Admissions open
              </div>
              <h1 className="font-display font-semibold leading-[1.05] mb-5" style={{ fontSize: 'clamp(2.5rem, 5vw, 4.25rem)' }}>
                Where the spiritual meets the <span className="relative inline-block"><span className="relative z-10">academic</span><span className="absolute left-0 right-0 bottom-1 h-2 bg-[#d4a017]/50 -z-0" aria-hidden="true" /></span>.
              </h1>
              <p className="text-lg sm:text-xl text-slate-200 max-w-2xl leading-relaxed mb-8">{brand.heroSub}</p>
              <div className="flex flex-wrap gap-3 mb-8">
                <Link to="/admissions/apply" className="h-12 px-6 inline-flex items-center justify-center rounded-lg bg-[#d4a017] text-[#0b2a4a] font-semibold hover:brightness-110">Apply now</Link>
                <Link to="/programmes" className="h-12 px-6 inline-flex items-center justify-center rounded-lg border border-white/40 text-white hover:bg-white/10">Explore programmes</Link>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 py-5 border-t border-b border-white/15">
                <Cred icon={<Shield size={16} />} label="Accredited" value="IAATI" />
                <Cred icon={<Landmark size={16} />} label="Affiliated" value="TCUA, USA" />
                <Cred icon={<Users size={16} />} label="Partner" value="La Plage Meta Verse, Abuja" />
                <Cred icon={<BadgeCheck size={16} />} label="Registered" value={`CAC RC ${brand.rcNumber}`} />
              </div>
              <p className="mt-3 text-sm text-slate-300">National accreditation (NUC, ACTS) in progress — see <Link to="/about/accreditation" className="underline hover:text-white">accreditation details</Link>.</p>
            </div>
            <div className="lg:col-span-5 relative">
              <PhotoSlot alt="CCTSRC learning and community" filename="hero.webp" aspect="4/5" motif="arches" archTop className="shadow-2xl" width={1200} height={1500} priority />
              <div className="absolute -left-2 sm:-left-6 bottom-10 bg-white text-slate-900 rounded-xl shadow-lg p-4 border border-slate-100 max-w-[180px]">
                <div className="flex items-center gap-2 text-[#0b2a4a] font-semibold mb-1"><Monitor size={16} /> Distance</div>
                <p className="text-sm text-slate-600">Live classes on Zoom · check Eskooly every 48h</p>
              </div>
              <div className="absolute -right-2 sm:-right-4 top-8 bg-[#d4a017] text-[#0b2a4a] rounded-xl shadow-lg p-4 max-w-[170px]">
                <div className="flex items-center gap-2 font-semibold mb-1"><MapPin size={16} /> On campus</div>
                <p className="text-sm">Residential study &amp; intensives in Jan, Jun, Aug</p>
              </div>
            </div>
          </div>
        </div>
        {/* Find your programme */}
        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 -mt-12 lg:-mt-16 pb-4">
          <div className="bg-white text-slate-900 rounded-2xl shadow-lg border border-slate-200 p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-end gap-4">
              <div className="flex-1">
                <p className="text-sm font-semibold text-[#0b2a4a] mb-1">Find your programme</p>
                <p className="text-sm text-slate-600 mb-3">Choose a level and mode to explore suitable pathways.</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="text-sm"><span className="block text-slate-700 mb-1">Level</span><select value={level} onChange={e=>setLevel(e.target.value)} className="w-full h-11 border border-slate-300 rounded-lg px-3 bg-white"><option value="certificate-diploma">Certificate & Diploma</option><option value="bachelor">Bachelor</option><option value="graduate">Graduate (Master/PhD)</option><option value="professional">Professional</option></select></label>
                  <label className="text-sm"><span className="block text-slate-700 mb-1">Mode</span><select value={mode} onChange={e=>setMode(e.target.value)} className="w-full h-11 border border-slate-300 rounded-lg px-3 bg-white"><option value="any">Any mode</option><option value="online">Online</option><option value="on-campus">On-campus</option><option value="blended">Online & On-campus</option></select></label>
                </div>
              </div>
              <button onClick={() => nav(`/programmes/${level}`)} className="h-11 px-6 rounded-lg bg-[#0b2a4a] text-white font-medium hover:bg-[#123a63] shrink-0">Find programmes</button>
            </div>
          </div>
        </div>
      </section>

      {/* 1. At a glance */}
      <section className="bg-[#fffdf7] pt-20 pb-16 sm:pt-24 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="At a glance" title="Formation grounded in faith and scholarship" lead="Key facts about study at CCTSRC, drawn from our programmes and learning offerings." />
          <StatBand stats={stats} />
        </div>
      </section>

      {/* 2. Who we are */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div className="relative">
            <PhotoSlot alt="Learning community at CCTSRC" filename="about.webp" aspect="16/10" motif="light" className="shadow-sm" width={1600} height={1000} />
            <div className="absolute -bottom-5 -right-2 sm:right-6 bg-[#0b2a4a] text-white rounded-xl p-4 sm:p-5 shadow-lg max-w-xs">
              <p className="text-sm sm:text-base leading-relaxed">“{brand.tagline.replace(/[�"�"]/g,'').trim()}” — a commitment to truth, wisdom, and faithful service.</p>
            </div>
          </div>
          <div>
            <SectionHeader eyebrow="Who we are" title="A spiritual base and an academic base" />
            <div className="space-y-4 text-slate-700 leading-relaxed">
              <p>Covenant Christian Theological Seminary & Research Centre (CCTSRC) integrates faith, scholarship, and practical ministry to equip learners for thoughtful leadership and service in their communities.</p>
              <p>We welcome students from diverse backgrounds and traditions, fostering an environment where spiritual formation and academic rigor strengthen one another for real-world impact.</p>
            </div>
            <ul className="mt-6 space-y-3">
              {['Formation that unites conviction with careful study','Learning that serves ministry, chaplaincy, and community life','Respectful engagement across Christian, Islamic, and African Traditional contexts'].map(t => (
                <li key={t} className="flex gap-3 text-slate-800"><span className="mt-0.5 h-6 w-6 rounded-full bg-[#d4a017]/15 text-[#0b2a4a] inline-flex items-center justify-center shrink-0"><Check size={14} /></span><span>{t}</span></li>
              ))}
            </ul>
            <Link to="/about" className="inline-flex items-center gap-1 mt-6 text-[#0b2a4a] font-medium hover:underline">About CCTSRC <ChevronRight size={16} /></Link>
          </div>
        </div>
      </section>

      {/* 3. For all faith traditions */}
      <section className="bg-[#fffdf7] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="Inclusive learning" title="For all faith traditions" lead="CCTSRC welcomes learners from diverse faith backgrounds in a spirit of respect, scholarship, and mutual understanding." />
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { title: 'Christian', quote: 'A pastor learns the heart of Islamic ethics.', tint: 'from-[#0b2a4a] to-[#123a63]', icon: <BookOpen className="w-8 h-8" /> },
              { title: 'Islamic', quote: 'An Imam studies principles of Christian pastoral care.', tint: 'from-[#134e4a] to-[#0b2a4a]', icon: <Globe2 className="w-8 h-8" /> },
              { title: 'African Traditional Religion', quote: 'A traditional religion practitioner gains tools for research and peacebuilding.', tint: 'from-[#334155] to-[#0b2a4a]', icon: <HeartHandshake className="w-8 h-8" /> },
            ].map(card => (
              <div key={card.title} className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white min-h-[320px] flex flex-col">
                <div className={`relative h-40 bg-gradient-to-br ${card.tint} text-white p-6 flex items-end`}> 
                  <div className="absolute inset-0 opacity-[0.12]" style={{backgroundImage:'radial-gradient(circle at 1px 1px,#fff 1px,transparent 0)', backgroundSize:'20px 20px'}} />
                  <div className="absolute top-5 right-5 h-14 w-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#f3d27a]">{card.icon}</div>
                  <h3 className="relative font-display text-2xl font-semibold">{card.title}</h3>
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <p className="text-slate-800 leading-relaxed text-[17px]">“{card.quote}”</p>
                  <p className="mt-4 text-sm text-slate-500">Learning in community with respect and integrity.</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 text-slate-700">Learning here is shaped by dialogue and respect—students engage one another with dignity while growing in knowledge and practice.</p>
        </div>
      </section>

      {/* 4. What you'll find */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="What you'll find" title="A formation that holds depth and practice together" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              ['01','Spiritual Depth','Formation grounded in faith, reflection, and character. Learning nurtures conviction alongside humility for service in diverse contexts.'],
              ['02','Academic Rigor','Scholarship, research, and disciplined study that sharpen thinking. Students engage texts and ideas with clarity and care.'],
              ['03','Interfaith Competence','Understanding and respectful engagement across traditions. Graduates are prepared to serve and collaborate in plural communities.'],
              ['04','Practical Relevance','Skills for ministry, chaplaincy, and leadership in real settings. Learning connects insight to compassionate, effective action.'],
            ].map(([n,t,d]) => (
              <div key={n} className="border-t border-slate-300 pt-4">
                <div className="text-sm font-semibold text-[#d4a017] mb-2">{n}</div>
                <h3 className="font-display text-xl font-semibold text-slate-900 mb-2">{t}</h3>
                <p className="text-slate-600 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Programmes */}
      <section className="bg-slate-50 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="Programmes" title="Pathways from foundations to advanced research" lead="Choose the level that fits your calling, experience, and goals. Every level blends on-campus study with distance learning on Zoom and Campus/Online intensives." />
          <ProgrammeTabs items={programmeItems} />
        </div>
      </section>

      {/* 6. How study is delivered */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="How you'll study" title="Residential, distance and intensive study" lead="Every programme blends on-campus and distance study: live Zoom classes for those far from Ado-Ekiti, and 3–5 day intensives three times a year. Exact dates are published annually on Eskooly." />
          <WeekStrip />
        </div>
      </section>

      {/* 7. Departments */}
      <section className="bg-[#0b2a4a] text-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="Departments" title="Areas of study and formation" lead="Explore the departments that shape teaching, research, and practice across CCTSRC." light action={<Link to="/departments" className="text-[#f3d27a] hover:text-white inline-flex items-center gap-1">View all <ChevronRight size={16} /></Link>} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {departments.map((d, i) => {
              const Icon = [BookOpen, GraduationCap, Globe2, Landmark, Sparkles, HeartHandshake, School, Scale, Users, Shield][i] || BookOpen
              return (
                <Link key={d} to="/departments" className="group rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-[#d4a017]/40 p-4 transition-colors">
                  <div className="h-10 w-10 rounded-lg bg-white/10 text-[#d4a017] inline-flex items-center justify-center mb-3"><Icon size={18} strokeWidth={1.5} /></div>
                  <div className="font-medium text-white leading-snug">{d}</div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* 8. Is this for you? */}
      <section className="bg-[#fffdf7] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-[#0b2a4a] mb-3">Is this for you?</p>
            <h2 className="font-display font-semibold text-slate-900" style={{ fontSize: 'clamp(2rem, 3.5vw, 3rem)', lineHeight: 1.1 }}>
              For those called to serve with wisdom, courage, and care.
            </h2>
          </div>
          <div className="lg:col-span-6">
            <ul className="space-y-5">
              {['Defend your faith with knowledge, not just passion.','Serve beyond the pulpit—in hospitals, military, schools, and government.','Africa needs scholars who pray and spiritual leaders who research.'].map(t => (
                <li key={t} className="flex gap-4 text-lg text-slate-800"><span className="mt-1 h-7 w-7 rounded-full bg-[#0b2a4a] text-[#d4a017] inline-flex items-center justify-center shrink-0"><Check size={16} /></span><span className="leading-relaxed">{t}</span></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 9. Chaplaincy */}
      <section className="relative">
        <PhotoSlot alt="Chaplaincy and service" filename="chaplaincy.webp" aspect="20/9" motif="circles" className="rounded-none min-h-[420px]" width={2000} height={900}
          overlay={<div className="absolute inset-0 bg-gradient-to-r from-[#0b2a4a]/95 via-[#0b2a4a]/80 to-[#0b2a4a]/40" />} />
        <div className="absolute inset-0">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-full flex items-center py-12">
            <div className="max-w-2xl text-white">
              <p className="text-sm font-semibold uppercase tracking-wide text-[#d4a017] mb-2">Chaplaincy</p>
              <h2 className="font-display font-semibold mb-4" style={{ fontSize: 'clamp(2rem, 3.2vw, 2.75rem)', lineHeight: 1.15 }}>Chaplaincy for real-world service</h2>
              <p className="text-slate-200 text-lg mb-6">Training that prepares compassionate, competent chaplains to serve people with dignity in diverse and demanding settings.</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                {[{i:Stethoscope,t:'Hospitals'},{i:Shield,t:'Prisons'},{i:GraduationCap,t:'Universities'},{i:BadgeCheck,t:'Military'},{i:School,t:'Schools'},{i:Briefcase,t:'Corporate'}].map(({i:Icon,t}) => (
                  <div key={t} className="flex items-center gap-2 text-sm"><span className="h-9 w-9 rounded-lg bg-white/10 border border-white/15 inline-flex items-center justify-center text-[#f3d27a]"><Icon size={16} strokeWidth={1.5} /></span><span>{t}</span></div>
                ))}
              </div>
              <Link to="/chaplain-corps" className="inline-flex h-11 px-5 items-center justify-center rounded-lg bg-[#d4a017] text-[#0b2a4a] font-semibold hover:brightness-110">Explore Chaplain Corps</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Learn your way */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div>
            <SectionHeader eyebrow="Learn your way" title="Reading-first short courses" lead="Clear lessons, inline knowledge checks, and progress tracking—designed for focus and low data, so you can learn at a steady pace." />
            <ul className="space-y-4 mb-6">
              {[{i:BookOpen,t:'Read at your pace',d:'Structured lessons you can return to anytime, on any device.'},{i:Check,t:'Test yourself',d:'Knowledge checks with explanations to reinforce understanding.'},{i:Clock,t:'Track progress',d:'See what you have completed and pick up where you left off.'}].map(({i:Icon,t,d}) => (
                <li key={t} className="flex gap-3"><span className="h-10 w-10 rounded-xl bg-[#0b2a4a]/5 text-[#0b2a4a] border border-[#0b2a4a]/10 inline-flex items-center justify-center shrink-0"><Icon size={18} strokeWidth={1.5} /></span><div><div className="font-medium text-slate-900">{t}</div><div className="text-slate-600 text-sm">{d}</div></div></li>
              ))}
            </ul>
            <button onClick={() => preview && nav(`/learn/${preview.c.slug}/${preview.l.id}`)} className="h-11 px-5 rounded-lg bg-[#0b2a4a] text-white font-medium hover:bg-[#123a63]">Try a free lesson</button>
          </div>
          <div className="relative">
            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 px-2 pb-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /><span className="ml-2 text-xs text-slate-500">Lesson reader</span></div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs uppercase tracking-wide text-[#0b2a4a] font-semibold mb-2">Lesson excerpt</p>
                <h3 className="font-display text-xl font-semibold text-slate-900 mb-2">Interfaith understanding in practice</h3>
                <p className="text-slate-700 leading-relaxed mb-4">Respectful engagement begins with listening—seeking to understand how others experience faith, community, and service before offering our own perspective.</p>
                <div className="rounded-lg border-l-4 border-[#d4a017] bg-[#fffdf7] p-3 mb-4"><p className="text-sm font-medium text-slate-900 mb-1">Key takeaway</p><p className="text-sm text-slate-700">Dialogue grows trust when it is rooted in humility, clarity, and care for the dignity of every person.</p></div>
                <HomeQuiz />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Featured short courses */}
      <section className="bg-[#fffdf7] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="Short courses" title="Featured short courses" lead="Self-paced, reading-first courses with knowledge checks and progress tracking." action={<Link to="/courses" className="text-[#0b2a4a] font-medium hover:underline inline-flex items-center gap-1">View all <ChevronRight size={16} /></Link>} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {courses.slice(0, 4).map(c => (
              <Link key={c.id} to={`/courses/${c.slug}`} className="group bg-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-md transition-shadow">
                <CourseCover course={c} className="h-36 w-full rounded-none" />
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 mb-2"><span className="text-xs font-medium text-slate-500">{c.category}</span><span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{c.level}</span></div>
                  <h3 className="font-semibold text-slate-900 mb-2 leading-snug group-hover:text-[#0b2a4a]">{c.title}</h3>
                  <p className="text-sm text-slate-600 mb-3">{courseLessonCount(c)} lessons · {courseMinutes(c)} min read</p>
                  <div className="flex items-center justify-between"><span className="font-semibold text-slate-900">{c.priceNGN === 0 ? 'Free' : formatNGN(c.priceNGN)}</span><span className="text-sm font-medium text-[#0b2a4a] inline-flex items-center gap-1">View <ChevronRight size={14} /></span></div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 12. Accreditation & affiliations */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="Accreditation & affiliations" title="Standing, partnerships, and progress" lead="We present our accreditations, affiliations, and registrations clearly—including items that are in progress." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {brand.accreditation.map(a => (
              <div key={a.name} className="border border-slate-200 rounded-xl p-5 bg-slate-50">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="h-10 px-3 rounded-lg bg-[#0b2a4a] text-[#f3d27a] inline-flex items-center font-semibold text-sm tracking-wide">{a.name.split(/[\s(]/)[0]}</div>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{a.name}</p>
              </div>
            ))}
            <div className="border border-slate-200 rounded-xl p-5 bg-slate-50">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="h-10 px-3 rounded-lg bg-[#0b2a4a] text-[#f3d27a] inline-flex items-center font-semibold text-sm tracking-wide">CAC</div>
                <StatusBadge status="accredited" />
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">Registered with the Corporate Affairs Commission (RC {brand.rcNumber}).</p>
            </div>
          </div>
          <div className="mt-6 text-slate-700 leading-relaxed max-w-3xl">
            <p>Our awards are theological and ministerial qualifications. <Link to="/official-notice" className="text-[#0b2a4a] font-medium underline">Read the Official Notice →</Link></p>
          </div>
        </div>
      </section>

      {/* 13. Leadership welcome */}
      <section className="bg-[#fffdf7] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5">
            <PhotoSlot alt={brand.leader.name} filename="leader.webp" aspect="4/5" motif="book" className="shadow-sm" width={800} height={1000} />
          </div>
          <div className="lg:col-span-7">
            <p className="text-sm font-semibold uppercase tracking-wide text-[#0b2a4a] mb-3">Leadership welcome</p>
            <div className="relative">
              <span className="absolute -top-4 -left-2 text-6xl text-[#d4a017]/30 font-display" aria-hidden="true">“</span>
              <blockquote className="font-display text-slate-900 leading-snug mb-6 pl-4" style={{ fontSize: 'clamp(1.5rem, 2.4vw, 2rem)' }}>
                CCTSRC is a center of academic excellence committed to raising sound scholars, visionary leaders, and professional chaplains through quality theological education, research, and leadership development.
              </blockquote>
            </div>
            <div className="mb-4">
              <div className="font-semibold text-slate-900 text-lg">{brand.leader.name}</div>
              <div className="text-slate-600">{brand.leader.role}</div>
            </div>
            <Link to="/about/leadership" className="inline-flex items-center gap-1 text-[#0b2a4a] font-medium hover:underline">Read more <ChevronRight size={16} /></Link>
          </div>
        </div>
      </section>

      {/* 14. News */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="News" title="Latest from CCTSRC" lead="Updates on admissions, academics, and learning opportunities." action={<Link to="/news" className="text-[#0b2a4a] font-medium hover:underline inline-flex items-center gap-1">All news <ChevronRight size={16} /></Link>} />
          <div className="grid md:grid-cols-3 gap-6">
            {news.map((n, i) => <NewsCard key={n.to} item={n} filename={`news-${i + 1}.webp`} demoMode={demoMode} />)}
          </div>
        </div>
      </section>

      {/* 15. FAQ */}
      <section className="bg-slate-50 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <SectionHeader eyebrow="FAQ" title="Questions and clear answers" lead="Honest information about accreditation, recognition, affiliations, and study at CCTSRC. For specific guidance, our admissions team is ready to help." />
            <Link to="/faq" className="text-[#0b2a4a] font-medium hover:underline inline-flex items-center gap-1">View all FAQs <ChevronRight size={16} /></Link>
          </div>
          <div className="lg:col-span-8 max-w-3xl">
            <FaqAccordion items={faqs} defaultOpen={0} />
          </div>
        </div>
      </section>

      {/* 16. Final CTA */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <CtaBand />
          <p className="sr-only">{officialNotice}</p>
        </div>
      </section>
    </div>
  )
}

function Cred({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-[#d4a017]">{icon}</div>
      <div>
        <div className="text-xs uppercase tracking-wide text-slate-300">{label}</div>
        <div className="text-sm font-medium text-white leading-snug">{value}</div>
      </div>
    </div>
  )
}

function HomeQuiz() {
  const [sel, setSel] = useState<string | null>(null)
  const correct = 'b'
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-[#0b2a4a] font-semibold mb-2">Knowledge check</p>
      <p className="font-medium mb-3 text-slate-900">Why is interfaith competence valuable in ministry and service?</p>
      <div className="space-y-2">
        {([['a','It discourages learning from others'],['b','It supports respectful understanding and service across communities'],['c','It replaces careful study']] as const).map(([id,t]) => {
          const checked = sel !== null
          const cls = !checked ? 'border-slate-200 hover:bg-slate-50' : id === correct ? 'border-emerald-300 bg-emerald-50' : id === sel ? 'border-rose-300 bg-rose-50' : 'border-slate-200'
          return <button key={id} disabled={checked} onClick={() => setSel(id)} className={`w-full text-left p-3 rounded-lg border text-sm transition-colors ${cls}`}>{t}{checked && id === correct ? ' — Correct' : ''}{checked && id === sel && id !== correct ? ' — Not quite' : ''}</button>
        })}
      </div>
      {sel && <div className="mt-3 text-sm bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-700"><strong>Explanation:</strong> Interfaith competence helps leaders engage respectfully, understand different traditions, and serve communities with wisdom and care.</div>}
    </div>
  )
}
