import { Link, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { brand, waLink } from '../config/brand'
import { useTitle } from '../lib/titles'
import { SectionHeader } from '../components/ui/SectionHeader'
import { OfficialNotice } from '../components/OfficialNotice'
import { Img } from '../components/ui/Img'
import { purpose, mission, vision, coreValues, interfaithStandards, history, historyPurposes, historyGrowth, pioneers, departmentalLecturers } from '../data/identity'
import { submitMessage } from '../lib/api/content'
import { fetchPublicSettings, fetchPublishedNews, publishedNewsLocal, settingsLocal } from '../lib/api/admin'
import { fmtDate } from './admin/adminUi'

export function AboutPage(){ useTitle('About CCTSRC'); return <Wrap title="Who we are" lead="An interfaith college of theological studies, research and chaplaincy in Ado-Ekiti, Ekiti State.">
  <div className="grid lg:grid-cols-3 gap-5 mb-5">
    <div className="bg-white border border-slate-200 rounded-xl p-5"><p className="text-xs uppercase tracking-wide text-[#d4a017] font-semibold mb-1">Purpose</p><p className="text-slate-700 text-sm leading-relaxed">{purpose}</p></div>
    <div className="bg-white border border-slate-200 rounded-xl p-5"><p className="text-xs uppercase tracking-wide text-[#d4a017] font-semibold mb-1">Mission</p><p className="text-slate-700 text-sm leading-relaxed">{mission}</p></div>
    <div className="bg-white border border-slate-200 rounded-xl p-5"><p className="text-xs uppercase tracking-wide text-[#d4a017] font-semibold mb-1">Vision</p><p className="text-slate-700 text-sm leading-relaxed">{vision}</p></div>
  </div>
  <div className="grid lg:grid-cols-2 gap-5 mb-5">
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <h2 className="text-xl font-semibold mb-3">Core values</h2>
      <div className="space-y-3">{coreValues.map(v => <div key={v.value} className="border-l-4 border-[#d4a017] pl-3"><p className="font-medium text-slate-900">{v.value}</p><p className="text-sm text-slate-600">{v.description}</p></div>)}</div>
    </section>
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <h2 className="text-xl font-semibold mb-3">History</h2>
      <p className="text-slate-700 text-sm leading-relaxed mb-3">{history}</p>
      <ul className="list-disc pl-5 text-slate-700 text-sm space-y-1 mb-3">{historyPurposes.map((x,i) => <li key={i}>{x}</li>)}</ul>
      <p className="text-slate-700 text-sm leading-relaxed">{historyGrowth}</p>
      <p className="text-sm text-slate-600 mt-3"><strong>Former name:</strong> {brand.formerName} · <strong>Location:</strong> {brand.address}</p>
    </section>
  </div>
  <section className="bg-white border border-slate-200 rounded-xl p-5 mb-5">
    <h2 className="text-xl font-semibold mb-2">Interfaith ethics & standards</h2>
    <p className="text-slate-700 mb-2">{interfaithStandards.intro}</p>
    <ul className="list-disc pl-5 text-slate-700 text-sm space-y-1 mb-3">{interfaithStandards.rules.map((x,i) => <li key={i}>{x}</li>)}</ul>
    <p className="text-sm font-medium text-slate-900 mb-1">Consequences of violations</p>
    <ul className="list-disc pl-5 text-slate-700 text-sm space-y-1">{interfaithStandards.consequences.map((x,i) => <li key={i}>{x}</li>)}</ul>
    <p className="text-sm mt-3"><Link to="/handbook" className="text-indigo-700 underline">Read the full Student Handbook →</Link></p>
  </section>
  <div className="grid sm:grid-cols-3 gap-3 mb-6">
    <Link to="/about/governance" className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><p className="font-semibold">Governance & leadership</p><p className="text-sm text-slate-600 mt-1">Board, offices and institutional goals →</p></Link>
    <Link to="/programmes" className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><p className="font-semibold">Programmes</p><p className="text-sm text-slate-600 mt-1">Browse all programmes and curricula →</p></Link>
    <Link to="/about/accreditation" className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><p className="font-semibold">Accreditation status</p><p className="text-sm text-slate-600 mt-1">Recognitions, affiliations and disclosure →</p></Link>
  </div>
  <OfficialNotice className="mb-6" />
</Wrap>}

export function AccreditationPage(){ useTitle('Accreditation & Affiliations'); return <Wrap title="Accreditation & Affiliations" lead="Recognitions, affiliations and partnerships as stated in the CCTSRC Prospectus 2025–2030, together with the prospectus's own disclosure on transferability.">
  <div className="grid md:grid-cols-2 gap-4 mb-6">
    {brand.accreditation.map(a => (
      <div key={a.name} className="bg-white border border-slate-200 rounded-xl p-4">
        <p className="font-medium text-slate-900">{a.name}</p>
        <p className={`text-sm mt-1 capitalize ${a.status === 'in progress' ? 'text-amber-700' : 'text-emerald-700'}`}>{a.status}</p>
      </div>
    ))}
  </div>
  <div className="bg-[#fffdf7] border border-[#d4a017]/40 rounded-xl p-5 mb-6">
    <h2 className="text-xl font-semibold mb-2">Disclosure on transferability</h2>
    <p className="text-slate-700 leading-relaxed">{brand.accreditationDisclosure}</p>
  </div>
  <p className="text-slate-700 mb-4">Registered with the Corporate Affairs Commission · RC {brand.rcNumber}</p>
  <OfficialNotice />
</Wrap>}

export function LeadershipPage(){ useTitle('Leadership'); return <Wrap title="Leadership" lead="Guiding the vision and mission of CCTSRC.">
  <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row gap-5 items-start mb-5">
    <Img alt={brand.leader.name} className="h-40 w-40 rounded-xl object-cover" fallbackText={brand.leader.name} variant="avatar" />
    <div><h2 className="text-2xl font-semibold">{brand.leader.name}</h2><p className="text-slate-600 mb-3">{brand.leader.role}</p><p className="text-slate-700 leading-relaxed">"{brand.shortName} is a center of academic excellence committed to raising sound scholars, visionary leaders, and professional chaplains through quality theological education, research, and leadership development."</p></div>
  </div>
  <div className="grid lg:grid-cols-2 gap-5 mb-5">
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <h2 className="text-xl font-semibold mb-3">Pioneers</h2>
      <div className="space-y-2">{pioneers.map(x => <div key={x.name} className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2 last:border-0"><div><p className="font-medium text-slate-900">{x.name}</p><p className="text-sm text-slate-600">{x.role}</p></div><a href={`tel:${x.phone.replace(/\s/g,'')}`} className="text-sm text-indigo-700 whitespace-nowrap">{x.phone}</a></div>)}</div>
    </section>
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <h2 className="text-xl font-semibold mb-3">Departmental lecturers</h2>
      <div className="space-y-2">{departmentalLecturers.map((x,i) => <div key={i} className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2 last:border-0"><div><p className="font-medium text-slate-900">{x.name}</p><p className="text-sm text-slate-600">{x.department}</p></div>{x.qualification && <span className="text-sm text-slate-500 whitespace-nowrap">{x.qualification}</span>}</div>)}</div>
    </section>
  </div>
  <p className="mb-6"><Link to="/about/governance" className="text-indigo-700 underline">Board of Trustees, offices and governance structure →</Link></p>
</Wrap>}

export function OfficialNoticePage(){ useTitle('Official Notice'); return <Wrap title="Official Notice" lead="Important information about qualifications conferred by CCTSRC."><OfficialNotice /></Wrap>}

export function SimpleInfoPage({ title }: { title: string }){ useTitle(title); return <Wrap title={title} lead="General information."><div className="bg-white border border-slate-200 rounded-xl p-5 text-slate-700 space-y-3"><p>Information for this page is being finalized. We are committed to providing clear and accurate guidance for prospective and current students.</p><p><strong>Contact Admissions for current details:</strong> <a className="text-indigo-700 underline" href={`mailto:${brand.email}`}>{brand.email}</a> or <a className="text-indigo-700 underline" href={waLink()} target="_blank" rel="noreferrer">WhatsApp</a>.</p></div></Wrap>}

export const departments = [
  ['biblical-studies','Biblical Studies','Study of Scripture, interpretation, and biblical foundations for ministry and scholarship.'],
  ['theological-studies','Theological Studies','Systematic reflection on faith, doctrine, and theological traditions.'],
  ['religious-studies','Religious Studies','Academic exploration of religion in society, history, and practice.'],
  ['church-history','Church History','Historical development of Christian communities, movements, and thought.'],
  ['mission-studies','Mission Studies','Mission, evangelism, and cross-cultural engagement in diverse contexts.'],
  ['pastoral-studies','Pastoral Studies','Pastoral care, leadership, and practical ministry formation.'],
  ['christian-education','Christian Education','Teaching, discipleship, and educational ministry.'],
  ['islamic-education','Islamic Education','Academic study and educational perspectives within Islamic contexts.'],
  ['african-traditional-education','African/Yoruba Traditional Education','Study of African and Yoruba traditional religious education and heritage.'],
  ['comparative-studies','Comparative Studies','Comparative and interfaith engagement across religious traditions.'],
] as const

export function DepartmentsPage(){ useTitle('Departments'); return <Wrap title="Departments" lead="Academic departments and areas of study at CCTSRC."><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{departments.map(([slug,name,desc])=> <Link key={slug} to={`/departments/${slug}`} className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><h2 className="font-semibold text-slate-900 mb-1">{name}</h2><p className="text-sm text-slate-600">{desc}</p></Link>)}</div></Wrap>}
export function DepartmentDetailPage(){ const {slug}=useParams(); const d=departments.find(x=>x[0]===slug); useTitle(d?d[1]:'Department'); if(!d) return <Wrap title="Department not found"><Link to="/departments" className="text-indigo-700 underline">Back to departments</Link></Wrap>; return <Wrap title={d[1]} lead={d[2]}><p className="text-slate-700 mb-4">Programmes and courses within this department support spiritual depth, academic rigor, and practical relevance. For current offerings and entry details, contact Admissions.</p><p><a className="text-indigo-700 underline" href={`mailto:${brand.email}`}>Contact Admissions for current details</a></p></Wrap>}

export function ResearchPage(){ useTitle('Research'); const areas=[['Biblical Interpretation','Careful study of biblical texts, contexts, and meaning.'],['Theological Ethics','Ethical reflection informed by theology and lived practice.'],['Church History','Historical inquiry into Christian communities and traditions.'],['Mission & Evangelism','Study of mission, outreach, and cross-cultural witness.'],['Pastoral Care','Research on care, counseling, and spiritual support.'],['Christian Education','Teaching, formation, and educational practice in faith contexts.'],['Interfaith Studies','Constructive study and dialogue across religious traditions.']]; const specs=['Old Testament/Hebrew Bible','New Testament/Greek Scripture','Systematic Theology','Practical Theology','African Religions','Church History','Missiology','Christian Education','Christian Leadership','AI Education','International Conflict Resolution','Islamic AI Education','Comparative Religion & Interfaith Dialogue','Christian Entrepreneurship']; return <Wrap title="Research & Publications" lead="Areas of inquiry and scholarly focus at CCTSRC."><SectionHeader title="Research areas" /><div className="grid sm:grid-cols-2 gap-4 mb-8">{areas.map(([t,d])=> <div key={t} className="bg-white border border-slate-200 rounded-xl p-4"><h3 className="font-semibold">{t}</h3><p className="text-sm text-slate-600">{d}</p></div>)}</div><h2 className="text-xl font-semibold mb-2">Graduate specializations</h2><ul className="list-disc pl-6 text-slate-700 columns-1 sm:columns-2 gap-8 mb-6">{specs.map(s=> <li key={s}>{s}</li>)}</ul><p><Link to="/publications" className="text-indigo-700 underline">View publications and publishing partner</Link></p></Wrap>}

export function PublicationsPage(){ useTitle('Publications'); return <Wrap title="Publications" lead="Scholarly publishing and featured works."><div className="bg-white border border-slate-200 rounded-xl p-5 mb-6"><h2 className="font-semibold mb-2">Publishing partner</h2><p className="text-slate-700">GAS Publisher (India) serves as an academic publishing partner for journals, books, magazines, dissertations, and theses.</p></div><div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-4"><Img alt="God in Our Mind cover" className="h-48 w-32 rounded-lg" fallbackText="Book cover" /><div><p className="text-sm text-slate-500 mb-1">Featured book</p><h3 className="text-xl font-semibold">God in Our Mind</h3><p className="text-slate-700">by {brand.leader.name}</p><p className="text-slate-600 mt-2">A reflective work exploring faith and understanding (short description; cover image slot available).</p></div></div></Wrap>}

export function ChaplainCorpsPage(){ useTitle('Chaplain Corps'); return <Wrap title="Chaplain Corps" lead="Chaplaincy training for service in diverse institutions and communities."><div className="bg-white border border-slate-200 rounded-xl p-5 text-slate-700 space-y-3"><p>Chaplaincy training supports service in hospitals, prisons, universities, military, schools, and corporate settings. The focus is on compassionate presence, ethical care, and practical ministry competence.</p><p>All chaplaincy training is conducted within CCTSRC. Induction ceremonies, ministerial licences, and additional certifications may be awarded through partnering association and chaplaincy institutions, in addition to CCTSRC's own awards, as noted in the Official Notice.</p><p><a className="text-indigo-700 underline" href={`mailto:${brand.email}`}>Contact Admissions for current details</a></p></div><OfficialNotice className="mt-6"/></Wrap>}

export function PartnersPage(){ useTitle('Partners'); const [sent,setSent]=useState(false); const [err,setErr]=useState(''); const [form,setForm]=useState({name:'',email:'',body:''});
 const submit=async(e:React.FormEvent)=>{ e.preventDefault(); setErr(''); try{ await submitMessage({type:'partner',name:form.name,email:form.email,subject:'Partnership enquiry',body:form.body}); setSent(true) }catch{ setErr('Something went wrong — please email us directly instead.') } };
 return <Wrap title="Partners & Affiliations" lead="Current partners and collaboration opportunities."><div className="grid md:grid-cols-2 gap-4 mb-8">{['La Plage Meta Verse, Abuja','GAS Publisher (India)','Triumphant Christian University of America (TCUA), USA'].map(p=> <div key={p} className="bg-white border border-slate-200 rounded-xl p-5"><Img alt={p} className="h-16 w-full rounded-lg mb-2" fallbackText={p} variant="wordmark"/><p className="font-medium">{p}</p></div>)}</div><SectionHeader title="Partner with us" lead="Interested in collaboration? Send us a message and our team will reply by email." /><form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-xl"><input required placeholder="Organization name" className="w-full h-11 border border-slate-300 rounded-lg px-3" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input required type="email" placeholder="Email" className="w-full h-11 border border-slate-300 rounded-lg px-3" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><textarea required placeholder="How would you like to partner?" className="w-full border border-slate-300 rounded-lg p-3" rows={4} value={form.body} onChange={e=>setForm({...form,body:e.target.value})}/>{sent? <p className="text-emerald-700 text-sm">Thanks — we've received your partnership interest. Our team will reply by email.</p>:<button className="h-11 px-5 rounded-lg bg-[#0b2a4a] text-white">Submit interest</button>}{err && <p className="text-red-600 text-sm">{err}</p>}</form></Wrap>}

export function NewsPage(){ useTitle('News'); const [items,setItems]=useState(()=>publishedNewsLocal()); useEffect(()=>{ fetchPublishedNews().then(setItems).catch(()=>{}) },[]); return <Wrap title="News & Announcements" lead="Announcements and updates from CCTSRC — admissions, academics, student life and short courses."><div className="space-y-4">{items.length? items.map(n=> <Link key={n.slug} to={`/news/${n.slug}`} className="block bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm"><p className="text-xs text-slate-500 mb-1">{n.category} · {fmtDate(n.at)}</p><h2 className="font-semibold text-slate-900 mb-1">{n.title}</h2><p className="text-slate-600 text-sm">{n.body}</p></Link>): <p className="text-slate-600">No news posts yet — check back soon, or contact Admissions for the latest information.</p>}</div></Wrap>}
export function NewsDetailPage(){ const {slug}=useParams(); const [items,setItems]=useState(()=>publishedNewsLocal()); useEffect(()=>{ fetchPublishedNews().then(setItems).catch(()=>{}) },[]); const n=items.find(x=>x.slug===slug); useTitle(n?n.title:'News'); if(!items.length && !n) return <Wrap title="Loading"><p className="text-slate-600">Loading…</p></Wrap>; if(!n) return <Wrap title="Not found"><Link to="/news" className="text-indigo-700 underline">Back to news</Link></Wrap>; return <Wrap title={n.title} lead={`${n.category} · ${fmtDate(n.at)}`}><div className="bg-white border border-slate-200 rounded-xl p-5 text-slate-700 whitespace-pre-line">{n.body}</div><p className="mt-4 text-sm"><Link to="/news" className="text-indigo-700 underline">← All news</Link></p></Wrap>}

export function ContactPage(){ useTitle('Contact'); const [sent,setSent]=useState(false); const [err,setErr]=useState(''); const [form,setForm]=useState({name:'',email:'',body:''});
 const submit=async(e:React.FormEvent)=>{ e.preventDefault(); setErr(''); try{ await submitMessage({type:'contact',...form}); setSent(true) }catch{ setErr('Something went wrong — please email us directly instead.') } };
 return <Wrap title="Contact CCTSRC" lead="Reach Admissions and the college office."><div className="grid md:grid-cols-2 gap-6"><div className="space-y-4"><div className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="font-semibold mb-2">Contact details</h2><p><strong>Address:</strong> {brand.address}</p><p><strong>Email:</strong> <a className="text-indigo-700 underline" href={`mailto:${brand.email}`}>{brand.email}</a></p><div className="mt-2">{brand.whatsappNumbers.map(n=> <a key={n} href={waLink(n)} target="_blank" rel="noreferrer" className="inline-flex mr-2 mb-2 h-10 px-4 items-center rounded-lg bg-emerald-600 text-white">WhatsApp {n}</a>)}</div><a className="text-indigo-700 underline text-sm" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(brand.address)}`} target="_blank" rel="noreferrer">Open in Google Maps</a></div></div><form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"><h2 className="font-semibold">Send a message</h2><input required placeholder="Your name" className="w-full h-11 border border-slate-300 rounded-lg px-3" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input required type="email" placeholder="Email" className="w-full h-11 border border-slate-300 rounded-lg px-3" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><textarea required placeholder="Message" className="w-full border border-slate-300 rounded-lg p-3" rows={5} value={form.body} onChange={e=>setForm({...form,body:e.target.value})}/>{sent? <p className="text-emerald-700 text-sm">Thanks — your message has been received. Admissions will reply by email or WhatsApp.</p>:<button className="h-11 px-5 rounded-lg bg-[#0b2a4a] text-white">Send</button>}{err && <p className="text-red-600 text-sm">{err}</p>}</form></div></Wrap>}

export function FaqPage(){ useTitle('FAQ'); const [stored,setStored]=useState(()=>settingsLocal().faq); useEffect(()=>{ fetchPublicSettings().then(s=>setStored(s.faq)).catch(()=>{}) },[]); const items:(readonly [string,string])[]=(stored.length? stored.map(f=>[f.q,f.a] as [string,string]) : [
['Is CCTSRC accredited?','CCTSRC is accredited by IAATI (International Accrediting Association of Theological Institutions). Registration with the National Universities Commission (NUC), recognition by the Association of Christian Theological Schools (ACTS), and certification of the chaplaincy programme by the Nigerian Chaplaincy Council are all in progress. Degrees, diplomas and certificates issued by CCTSRC are institutional credentials: transferability to other institutions is not guaranteed and is subject to the receiving institution\'s policies. Students are informed of this before enrolment. See the Official Notice for full wording.'],
['Is it recognized by the Federal Government?','CCTSRC is registered with the Corporate Affairs Commission under the Companies and Allied Matters Act (CAMA) as a non-profit interfaith educational institution — RC '+brand.rcNumber+'. Nigerian national accreditation (NUC) is in progress. Please refer to the Official Notice for the nature of qualifications conferred.'],
['Is it affiliated with any university?','Affiliated with Triumphant Christian University of America (TCUA), USA, and partnered with La Plage Meta Verse, Abuja, which delivers the professional certificate component of the Bachelor with Professional Certificates programme.'],
['Is the certificate recognized in academic institutions?','Recognised by receiving institutions at their discretion. The prospectus is explicit that CCTSRC credentials are institutional and that transferability is subject to the receiving institution\'s policies — always confirm with the institution you intend to transfer to.'],
['Which denominations accept it?','CCTSRC admits students of any religion or none — no doctrinal or religious test is required for admission. Its interfaith standing is built on academic study rather than denominational affiliation.'],
['What does it cost?','Tuition is fully subsidised through donations, grants and institutional support — students pay only registration, handouts, library, portal, ID and other maintenance/service fees, plus graduation fees at the end. See the full fee schedule, payment plans and five scholarships on the Fees page.'],
['How are programmes delivered — online or on campus?','Every programme is a mix of residential study at the Ado-Ekiti campus and distance study via live Zoom classes, with mandatory Campus/Online intensives in January, June and August (3–5 days). The residential/distance ratio varies by level: certificates are fully residential (or fully distance), PhD is 40% residential / 60% distance. Distance students check Eskooly at least every 48 hours.'],
['Who can apply?','Students of any religion or none, male and female, without discrimination. Requirements vary by level — from a secondary school certificate (WAEC/NECO) for certificates, to a bachelor\'s degree for master\'s, to a master\'s degree plus a 3,000-word research proposal for PhD. Every applicant signs the Interfaith Ethics Pledge.'],
]); const [open,setOpen]=useState<number|null>(0); return <Wrap title="Frequently Asked Questions"><div className="space-y-2 mb-6">{items.map(([q,a],i)=>(<div key={q} className="bg-white border border-slate-200 rounded-xl"><button onClick={()=>setOpen(open===i?null:i)} className="w-full flex items-center justify-between gap-4 p-4 text-left"><span className="font-medium">{q}</span><span>{open===i?'−':'+'}</span></button>{open===i && <div className="px-4 pb-4 text-slate-700">{a}</div>}</div>))}</div><p className="mb-6 text-sm"><Link to="/handbook" className="text-indigo-700 underline">Student Handbook</Link> · <Link to="/fees" className="text-indigo-700 underline">Fees & scholarships</Link> · <Link to="/admissions/requirements" className="text-indigo-700 underline">Admission requirements</Link></p><OfficialNotice/></Wrap>}

export function TermsPage(){ useTitle('Terms of Service'); return <Wrap title="Terms of Service" lead="Terms governing use of the CCTSRC website, student portal, and learning services.">
  <div className="bg-white border border-slate-200 rounded-xl p-5 text-slate-700 space-y-4">
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">About these terms</h2><p>These terms apply to your use of the Chosen College of Theological Studies, Research &amp; Chaplaincy (CCTSRC) website, application forms, student portal, and learning features. By using the service, you agree to use it lawfully and respectfully.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Accounts and eligibility</h2><p>You are responsible for keeping your account credentials secure and for activity under your account. You must provide accurate information when creating an account or submitting an application.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Applications, documents, and academic records</h2><p>Admissions applications may collect personal, educational, and supporting information needed to assess eligibility. Where an application form includes an optional faith-tradition question, providing it is voluntary; it is used only for appropriate admissions/academic support context and is visible only to authorized admissions/super-admin staff as configured by policy. Uploaded documents, grades, attendance, requests, and finance records are handled as institutional records subject to college policy and applicable law.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Learning, voice, and AI features</h2><p>Course content, read-aloud, and AI tutor features are provided to support learning. AI-generated responses may be incomplete or incorrect and must not be relied on as legal, medical, financial, emergency, or authoritative religious counseling advice. Voice features require your permission before microphone use.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Acceptable use</h2><p>You must not misuse the service, attempt unauthorized access, interfere with security, upload malicious content, or infringe intellectual property rights. CCTSRC may suspend or restrict access where misuse, security risk, or policy violation is identified.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Changes and contact</h2><p>CCTSRC may update these terms as services change. Questions can be directed to Admissions through the Contact page.</p></section>
    <p className="text-sm text-slate-500 border-t border-slate-200 pt-3">This page is provided for platform transparency and should be reviewed by CCTSRC&apos;s legal counsel before final launch, including compliance with the Nigeria Data Protection Act and other applicable laws. This is not legal advice.</p>
  </div>
</Wrap>}

export function PrivacyPage(){ useTitle('Privacy Policy'); return <Wrap title="Privacy Policy" lead="How CCTSRC handles personal, academic, voice, and AI-related data on this platform.">
  <div className="bg-white border border-slate-200 rounded-xl p-5 text-slate-700 space-y-4">
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Data we collect</h2><p>Depending on how you use the platform, we may collect account details (name, email), application information (including educational background, submitted documents, and an optional faith-tradition question), learning records (enrolments, progress, quiz/study activity, grades, attendance, requests), finance records (invoices, receipts, holds where applicable), and support messages.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">How data is used</h2><p>Data is used to operate the website and portal, process applications, deliver courses, manage academic and finance records, provide support, maintain security, and improve reliability. Access is role-based: staff only see data needed for their role.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Voice features</h2><p>If you use read-aloud or voice tutor features, your browser may request microphone permission. <strong>CCTSRC does not store raw audio recordings.</strong> Browser speech recognition may process audio through your browser/vendor service under their own privacy terms. Transcript text may be shown in the UI for review before sending where applicable.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">AI tutor and providers</h2><p>When AI tutor is enabled, your question and relevant lesson/context may be sent to configured AI provider(s) to generate a response. CCTSRC does not intentionally send your name, email, or student ID to AI providers. Provider configuration, data-use terms, and training restrictions are managed by administrators; approved providers and policies should be documented before launch. AI outputs may be inaccurate.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Retention and deletion</h2><p>We retain data for as long as needed for educational, administrative, legal, and security purposes. Tutor conversation text retention/deletion controls may be available in the product; operational backups may retain data for a limited period. You may request account/data deletion subject to college policy, legal obligations, and legitimate recordkeeping requirements.</p></section>
    <section className="space-y-2"><h2 className="font-semibold text-slate-900">Security</h2><p>We use role-based access controls and platform security controls. No method of transmission or storage is completely secure; please report suspected issues through official contact channels.</p></section>
    <p className="text-sm text-slate-500 border-t border-slate-200 pt-3">This privacy page should be reviewed by CCTSRC&apos;s legal counsel before final launch, including compliance with the Nigeria Data Protection Act (NDPA) and other applicable laws. This is not legal advice.</p>
  </div>
</Wrap>}

export function Wrap({ title, lead, children }: { title: string; lead?: string; children?: any }) {
  return <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10"><h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mb-2">{title}</h1>{lead && <p className="text-slate-600 mb-8 max-w-3xl">{lead}</p>}{children}</div>
}
