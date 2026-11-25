import { Link } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { OfficialNotice } from '../components/OfficialNotice'
import { Wrap } from './SitePages'
import { brand } from '../config/brand'
import {
  feeColumns, tuitionFees, additionalFees, tuitionExplanation,
  paymentSchedule, refundPolicy, scholarships, scholarshipTerms, auditFees,
} from '../data/fees'
import {
  gradingScale, gpaNotes, classOfDegree, creditHourNotes, academicStatus,
  reactivationNote, attendancePolicy, registrationPolicy, zoomPolicy,
  extensionRetake, gradeAppeals, probationPolicy, graduationRequirements,
  graduationCeremony, advisingPolicy, calendarNote,
} from '../data/academics'
import {
  entryRequirements, admissionIntro, admissionClassifications,
  applicationValidity, transferCredits, deliveryMix, deliveryNotes,
} from '../data/admissions'
import { governance, boardOfTrustees, administrativeLeadership, institutionalGoals } from '../data/identity'
import { handbook, ethicsPledge, type HandbookBlock } from '../data/handbook'

function Card({ title, children, id }: { title?: string; id?: string; children: any }) {
  return <section id={id} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 sm:p-6 mb-5">{title && <h2 className="text-xl font-semibold mb-3">{title}</h2>}{children}</section>
}

function Bullets({ items }: { items: string[] }) {
  return <ul className="list-disc pl-5 text-[var(--muted)] space-y-1">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
}

// Requirement level → the programme group page that lists them
const levelLinks: Record<string, string> = {
  Certificate: '/programmes/certificate-diploma',
  Diploma: '/programmes/certificate-diploma',
  Bachelor: '/programmes/bachelor',
  Master: '/programmes/graduate',
  PhD: '/programmes/graduate',
}

// ─────────────────────────────────────────────────────────── FEES ────────
export function FeesPage() {
  useTitle('Fees & Scholarships')
  const table = (rows: typeof tuitionFees, caption: string) => (
    <div className="overflow-x-auto mb-6">
      <table className="w-full text-sm min-w-[640px]">
        <caption className="text-left font-semibold text-[var(--ink)] pb-2">{caption}</caption>
        <thead>
          <tr className="border-b border-[var(--border)] text-left text-[var(--muted)]">
            <th className="py-2 pr-3 font-medium">Item</th>
            {feeColumns.map(c => <th key={c} className="py-2 px-2 font-medium text-right">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.label} className="border-b border-slate-100">
              <td className="py-2 pr-3 text-slate-800">{r.label}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</td>
              {r.values.map((v, i) => <td key={i} className="py-2 px-2 text-right text-[var(--muted)]">{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  return <Wrap title="Fees & Scholarships" lead="Fee schedule for the 2025–2029 academic years, payment terms, refunds, and scholarships. Tuition itself is fully subsidised.">
    <Card title="Why tuition is free"><p className="text-[var(--muted)] leading-relaxed">{tuitionExplanation}</p></Card>
    <Card title="Tuition & compulsory fees (per semester unless stated)">{table(tuitionFees, 'Core fees by programme level')}</Card>
    <Card title="Additional fees">{table(additionalFees, 'Programme-specific and optional fees')}</Card>
    <Card title="Payment schedule">
      <Bullets items={paymentSchedule} />
      <p className="text-sm text-[var(--muted)] mt-3">Bank details and the current session's invoice are issued at registration and published on Eskooly.</p>
    </Card>
    <Card title="Refund policy">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Situation</th><th className="py-2 font-medium">Refund</th></tr></thead>
        <tbody>{refundPolicy.map(r => <tr key={r.situation} className="border-b border-slate-100"><td className="py-2 pr-3 text-slate-800">{r.situation}</td><td className="py-2 text-[var(--muted)]">{r.refund}</td></tr>)}</tbody>
      </table>
    </Card>
    <Card title="Scholarships">
      <div className="grid sm:grid-cols-2 gap-4 mb-4">{scholarships.map(s => (
        <div key={s.name} className="border border-[var(--border)] rounded-xl p-4 bg-[var(--bg)]">
          <p className="font-semibold text-[var(--ink)]">{s.name}</p>
          <p className="text-sm text-[var(--muted)] mt-1">{s.criteria}</p>
          <p className="text-sm font-medium text-[#0b2a4a] mt-2">{s.award}</p>
        </div>
      ))}</div>
      <p className="text-sm text-[var(--muted)] bg-amber-50 border border-amber-200 rounded-lg p-3">{scholarshipTerms}</p>
    </Card>
    <Card title="Auditing a course">
      <p className="text-[var(--muted)] mb-2">Courses may be audited without credit or grades:</p>
      <ul className="text-[var(--muted)] space-y-1">{auditFees.map(a => <li key={a.group}>• <strong>{a.group}:</strong> {a.fee}</li>)}</ul>
    </Card>
    <OfficialNotice />
  </Wrap>
}

// ───────────────────────────────────────── ADMISSIONS REQUIREMENTS ───────
export function AdmissionsRequirementsPage() {
  useTitle('Admission Requirements')
  return <Wrap title="Admission Requirements" lead={admissionIntro}>
    <div className="grid lg:grid-cols-2 gap-5 mb-5">
      {entryRequirements.map(l => (
        <section key={l.level} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-xl font-semibold">{l.title}</h2>
            <Link to={levelLinks[l.level] || '/programmes'} className="text-sm text-[var(--accent-text)] underline whitespace-nowrap">View {l.level} programmes</Link>
          </div>
          <Bullets items={l.requirements} />
        </section>
      ))}
    </div>
    <Card title="Admission classifications">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Classification</th><th className="py-2 pr-3 font-medium">When it applies</th><th className="py-2 font-medium">Conditions</th></tr></thead>
          <tbody>{admissionClassifications.map(c => <tr key={c.classification} className="border-b border-slate-100 align-top"><td className="py-2 pr-3 font-medium text-[var(--ink)]">{c.classification}</td><td className="py-2 pr-3 text-[var(--muted)]">{c.description}</td><td className="py-2 text-[var(--muted)]">{c.conditions}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mt-3">{applicationValidity}</p>
    </Card>
    <Card title="Transfer credits">
      <p className="text-[var(--muted)] font-medium mb-2">Eligibility</p>
      <Bullets items={transferCredits.eligibility} />
      <p className="text-[var(--muted)] font-medium mb-2 mt-4">Maximum transferable credits</p>
      <table className="w-full text-sm mb-4">
        <tbody>{transferCredits.limits.map(l => <tr key={l.programme} className="border-b border-slate-100"><td className="py-2 text-slate-800">{l.programme}</td><td className="py-2 text-right text-[var(--muted)]">{l.limit}</td></tr>)}</tbody>
      </table>
      <p className="text-[var(--muted)] font-medium mb-2">Procedure</p>
      <Bullets items={transferCredits.procedure} />
    </Card>
    <Card title="How programmes are delivered">
      <div className="overflow-x-auto mb-4">
        <table className="w-full text-sm min-w-[520px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Level</th><th className="py-2 px-2 font-medium text-right">Residential</th><th className="py-2 px-2 font-medium text-right">Distance</th><th className="py-2 font-medium text-right">Intensives / year</th></tr></thead>
          <tbody>{deliveryMix.map(d => <tr key={d.programme} className="border-b border-slate-100"><td className="py-2 pr-3 text-slate-800">{d.programme}</td><td className="py-2 px-2 text-right text-[var(--muted)]">{d.residential}</td><td className="py-2 px-2 text-right text-[var(--muted)]">{d.distance || '—'}</td><td className="py-2 text-right text-[var(--muted)]">{d.intensives}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="border border-[var(--border)] rounded-xl p-4"><p className="font-medium mb-1">Residential track</p><Bullets items={deliveryNotes.residential} /></div>
        <div className="border border-[var(--border)] rounded-xl p-4"><p className="font-medium mb-1">Distance track</p><Bullets items={deliveryNotes.distance} /></div>
        <div className="border border-[var(--border)] rounded-xl p-4"><p className="font-medium mb-1">Campus/Online intensives</p><Bullets items={deliveryNotes.intensives} /></div>
      </div>
    </Card>
    <div className="flex flex-wrap gap-3 mb-6">
      <Link to="/admissions/apply" className="h-11 px-6 inline-flex items-center rounded-lg bg-[var(--ink)] text-white font-medium">Apply now</Link>
      <Link to="/fees" className="h-11 px-6 inline-flex items-center rounded-lg border border-[var(--border)] text-slate-800 font-medium">View fees & scholarships</Link>
      <Link to="/admissions" className="h-11 px-6 inline-flex items-center rounded-lg border border-[var(--border)] text-slate-800 font-medium">How to apply</Link>
    </div>
    <OfficialNotice />
  </Wrap>
}

// ───────────────────────────────────────────────────── ACADEMICS ─────────
export function AcademicsPage() {
  useTitle('Academics & Policies')
  return <Wrap title="Academics & Policies" lead="Grading, credit hours, registration, attendance, academic status, appeals and graduation — as published in the CCTSRC Prospectus 2025–2030.">
    <Card title="Grading scale (4.0 scale)">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[520px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Letter</th><th className="py-2 pr-3 font-medium">Percent</th><th className="py-2 pr-3 font-medium">Points</th><th className="py-2 font-medium">Meaning</th></tr></thead>
          <tbody>{gradingScale.map(g => <tr key={g.letter} className="border-b border-slate-100"><td className="py-2 pr-3 font-semibold text-[var(--ink)]">{g.letter}</td><td className="py-2 pr-3 text-[var(--muted)]">{g.percent}</td><td className="py-2 pr-3 text-[var(--muted)]">{g.points}</td><td className="py-2 text-[var(--muted)]">{g.meaning}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mt-3">Grades are calculated from continuous assessment and the final examination, as published in each course syllabus.</p>
    </Card>
    <Card title="GPA & class of degree">
      <Bullets items={gpaNotes} />
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-sm min-w-[420px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Classification</th><th className="py-2 font-medium">CGPA range</th></tr></thead>
          <tbody>{classOfDegree.map(c => <tr key={c.classification} className="border-b border-slate-100"><td className="py-2 pr-3 text-slate-800">{c.classification}</td><td className="py-2 text-[var(--muted)]">{c.range}</td></tr>)}</tbody>
        </table>
      </div>
    </Card>
    <Card title="Credit hours & study load"><Bullets items={creditHourNotes} /></Card>
    <Card title="Registration & add/drop">
      <p className="text-[var(--muted)] font-medium mb-1">Registration windows</p>
      <Bullets items={registrationPolicy.schedule} />
      <p className="text-[var(--muted)] font-medium mb-2 mt-4">Add/drop deadlines</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Window</th><th className="py-2 pr-3 font-medium">Refund</th><th className="py-2 pr-3 font-medium">Notation</th><th className="py-2 font-medium">Grade</th></tr></thead>
          <tbody>{registrationPolicy.addDrop.map(a => <tr key={a.window} className="border-b border-slate-100"><td className="py-2 pr-3 text-slate-800">{a.window}</td><td className="py-2 pr-3 text-[var(--muted)]">{a.refund}</td><td className="py-2 pr-3 text-[var(--muted)]">{a.notation}</td><td className="py-2 text-[var(--muted)]">{a.grade}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mt-3">{registrationPolicy.lateAdds}</p>
      <p className="text-sm text-[var(--muted)] mt-2">{registrationPolicy.withdrawalPetition}</p>
      <p className="text-[var(--muted)] font-medium mb-2 mt-4">Course load</p>
      <Bullets items={registrationPolicy.courseLoad} />
    </Card>
    <Card title="Attendance">
      <p className="text-[var(--muted)] mb-3">{attendancePolicy.general}</p>
      <div className="grid sm:grid-cols-2 gap-4">
        <div><p className="font-medium text-[var(--ink)] mb-1">Excused absences</p><Bullets items={attendancePolicy.excused} /></div>
        <div><p className="font-medium text-[var(--ink)] mb-1">Not excused</p><p className="text-[var(--muted)]">{attendancePolicy.notExcused}</p></div>
      </div>
      <p className="font-medium text-[var(--ink)] mb-1 mt-4">Penalties for unexcused absence</p>
      <Bullets items={attendancePolicy.penalties} />
      <p className="font-medium text-[var(--ink)] mb-1 mt-4">Procedure</p>
      <Bullets items={attendancePolicy.procedure} />
      <p className="text-sm text-[var(--muted)] mt-3">{attendancePolicy.tracking}</p>
    </Card>
    <Card title="Live class (Zoom) etiquette"><Bullets items={zoomPolicy} /></Card>
    <Card title="Academic standing & probation">
      <p className="text-[var(--muted)] font-medium mb-1">Status types</p>
      <div className="overflow-x-auto mb-4">
        <table className="w-full text-sm min-w-[560px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium">Definition</th><th className="py-2 font-medium">Limit</th></tr></thead>
          <tbody>{academicStatus.map(s => <tr key={s.status} className="border-b border-slate-100 align-top"><td className="py-2 pr-3 font-medium text-[var(--ink)]">{s.status}</td><td className="py-2 pr-3 text-[var(--muted)]">{s.definition}</td><td className="py-2 text-[var(--muted)]">{s.limit}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mb-4">{reactivationNote}</p>
      <p className="text-[var(--muted)] font-medium mb-1">Probation triggers</p>
      <Bullets items={probationPolicy.triggers} />
      <p className="text-[var(--muted)] font-medium mb-1 mt-3">Terms of probation</p>
      <Bullets items={probationPolicy.terms} />
      <p className="text-[var(--muted)] mb-1 mt-3"><strong>Removal:</strong> {probationPolicy.removal}</p>
      <p className="text-[var(--muted)] font-medium mb-1 mt-3">Dismissal may follow if</p>
      <Bullets items={probationPolicy.dismissal} />
      <p className="text-[var(--muted)] font-medium mb-1 mt-3">Rights of dismissed students</p>
      <Bullets items={probationPolicy.dismissedRights} />
    </Card>
    <Card title="Extensions, retakes & grade appeals">
      <p className="text-[var(--muted)] font-medium mb-1">Valid grounds for an extension</p>
      <Bullets items={extensionRetake.extensionGrounds} />
      <p className="text-sm text-[var(--muted)] mt-1">Not grounds: {extensionRetake.notGrounds}</p>
      <p className="text-[var(--muted)] font-medium mb-2 mt-3">How retakes affect your GPA</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Scenario</th><th className="py-2 pr-3 font-medium">Transcript</th><th className="py-2 font-medium">GPA</th></tr></thead>
          <tbody>{extensionRetake.retakes.map(r => <tr key={r.scenario} className="border-b border-slate-100 align-top"><td className="py-2 pr-3 text-slate-800">{r.scenario}</td><td className="py-2 pr-3 text-[var(--muted)]">{r.transcript}</td><td className="py-2 text-[var(--muted)]">{r.gpa}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mt-2">{extensionRetake.retakeLimits}</p>
      <p className="text-[var(--muted)] font-medium mb-1 mt-4">Grade appeal grounds</p>
      <Bullets items={gradeAppeals.grounds} />
      <p className="text-sm text-[var(--muted)] mt-1">Not grounds: {gradeAppeals.notGrounds}</p>
      <p className="text-[var(--muted)] font-medium mb-1 mt-3">Appeal timeline</p>
      <Bullets items={gradeAppeals.timeline} />
      <p className="text-sm text-[var(--muted)] mt-2">{gradeAppeals.reports.join(' ')}</p>
    </Card>
    <Card title="Graduation">
      <p className="text-[var(--muted)] font-medium mb-1">Requirements</p>
      <Bullets items={graduationRequirements} />
      <p className="text-[var(--muted)] mt-3">{graduationCeremony}</p>
    </Card>
    <Card title="Advising & academic calendar">
      <Bullets items={advisingPolicy} />
      <p className="text-[var(--muted)] mt-3">{calendarNote}</p>
    </Card>
    <OfficialNotice />
  </Wrap>
}

// ──────────────────────────────────────────────────── GOVERNANCE ─────────
export function GovernancePage() {
  useTitle('Governance & Leadership')
  return <Wrap title="Governance & Leadership" lead="How CCTSRC is constituted and led — an interfaith board, appointed officers, and an academic council with equal representation.">
    <Card title="Legal standing"><p className="text-[var(--muted)]">{governance.registration}</p><p className="text-[var(--muted)] mt-2">Registered with the Corporate Affairs Commission · RC {brand.rcNumber}.</p></Card>
    <Card title="Board of Trustees (Interfaith Council)">
      <p className="text-[var(--muted)] mb-3">{governance.board.intro}</p>
      <div className="overflow-x-auto mb-4">
        <table className="w-full text-sm min-w-[420px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Seat</th><th className="py-2 font-medium">Representation</th></tr></thead>
          <tbody>{governance.board.seats.map(s => <tr key={s.seat} className="border-b border-slate-100"><td className="py-2 pr-3 text-slate-800">{s.seat}</td><td className="py-2 text-[var(--muted)]">{s.rep}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-[var(--muted)]">{governance.board.authority}</p>
      <h3 className="font-semibold mt-5 mb-2">Current board members</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        {boardOfTrustees.map(b => <div key={b.position} className="border border-[var(--border)] rounded-xl p-3 bg-[var(--bg)]"><p className="text-xs text-slate-500">{b.position}</p><p className="font-medium text-[var(--ink)]">{b.name}</p></div>)}
      </div>
    </Card>
    <Card title="Offices & responsibilities">
      <div className="space-y-3">{governance.roles.map(r => <div key={r.role} className="border-l-4 border-[var(--accent)] pl-3"><p className="font-semibold text-[var(--ink)]">{r.role}</p><p className="text-[var(--muted)] text-sm">{r.detail}</p></div>)}</div>
    </Card>
    <Card title="Administrative leadership">
      <div className="grid sm:grid-cols-2 gap-3">
        {administrativeLeadership.map(p => <div key={p.position} className="border border-[var(--border)] rounded-xl p-3"><p className="text-xs text-slate-500">{p.position}</p><p className={`font-medium ${p.name === 'Position open' ? 'text-amber-700' : 'text-[var(--ink)]'}`}>{p.name}</p></div>)}
      </div>
    </Card>
    <Card title="Institutional goals (2025–2030)">
      <div className="grid sm:grid-cols-2 gap-4">
        {institutionalGoals.map(g => <div key={g.goal} className="border border-[var(--border)] rounded-xl p-4"><p className="font-semibold text-[var(--ink)] mb-1">{g.goal}</p><Bullets items={g.objectives} /></div>)}
      </div>
    </Card>
    <OfficialNotice />
  </Wrap>
}

// ────────────────────────────────────────────────────── HANDBOOK ─────────
function Block({ b }: { b: HandbookBlock }) {
  if (b.type === 'p') return <p className="text-[var(--muted)] leading-relaxed mb-3">{b.text}</p>
  if (b.type === 'ul') return <div className="mb-3"><Bullets items={b.items} /></div>
  return (
    <div className="overflow-x-auto mb-4">
      <table className="w-full text-sm min-w-[520px]">
        <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]">{b.head.map(h => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>{b.rows.map((r, i) => <tr key={i} className="border-b border-slate-100 align-top">{r.map((c, j) => <td key={j} className="py-2 pr-3 text-[var(--muted)]">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export function HandbookPage() {
  useTitle('Student Handbook')
  const parts = Array.from(new Set(handbook.map(h => h.part)))
  return <Wrap title="Student Handbook" lead="Code of Conduct and Institutional Policies, reproduced from the CCTSRC Prospectus 2025–2030 (Parts Four and Five). Every student signs the Enrollment Agreement affirming they have read this handbook.">
    <nav className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 mb-6 text-sm">
      <p className="font-semibold mb-2">On this page</p>
      <div className="grid sm:grid-cols-2 gap-x-6">
        {parts.map(p => (
          <div key={p} className="mb-2">
            <p className="text-slate-500 text-xs uppercase tracking-wide mb-1">{p}</p>
            <ul className="space-y-0.5">{handbook.filter(h => h.part === p).map(h => <li key={h.id}><a href={`#${h.id}`} className="text-[var(--accent-text)] hover:underline">{h.number} {h.title}</a></li>)}</ul>
          </div>
        ))}
      </div>
    </nav>
    {parts.map(p => (
      <div key={p}>
        <h2 className="font-display text-2xl font-semibold text-[var(--ink)] mt-8 mb-3">{p}</h2>
        {handbook.filter(h => h.part === p).map(h => (
          <Card key={h.id} id={h.id}>
            <p className="text-xs text-slate-500 mb-1">§{h.number}</p>
            <h3 className="text-xl font-semibold mb-3">{h.title}</h3>
            {h.blocks.map((b, i) => <Block key={i} b={b} />)}
          </Card>
        ))}
      </div>
    ))}
    <Card title="Interfaith Ethics Pledge (Appendix A)">
      <p className="text-[var(--muted)] mb-3">Signed by every student upon admission and re-signed annually:</p>
      <ol className="list-decimal pl-5 text-[var(--muted)] space-y-2">{ethicsPledge.map((p, i) => <li key={i}>{p}</li>)}</ol>
    </Card>
    <OfficialNotice />
  </Wrap>
}
