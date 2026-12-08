import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Lock, Search } from 'lucide-react'
import { fetchLearnerProgressReport } from '../../lib/api/admin'
import { credentialTypeLabel, normalizeCredentialType, CREDENTIAL_TYPE_LABELS } from '../../types'
import { Badge, Btn, Card, Empty, Input, Loading, PageTitle, Select, downloadCsv, fmtDateTime } from './adminUi'

export default function AdminLearnersReportPage() {
  const report = useQuery({ queryKey: ['admin', 'learner-report'], queryFn: fetchLearnerProgressReport })
  const [q, setQ] = useState('')
  const [course, setCourse] = useState('all')
  const [cred, setCred] = useState('all')
  const [status, setStatus] = useState('all')

  const rows = useMemo(() => (report.data || []).filter(r => {
    const hay = `${r.learnerName} ${r.learnerEmail} ${r.courseTitle}`.toLowerCase()
    if (q && !hay.includes(q.toLowerCase())) return false
    if (course !== 'all' && r.courseTitle !== course) return false
    if (cred !== 'all' && normalizeCredentialType(r.credentialType) !== cred) return false
    if (status === 'certified' && !r.certified) return false
    if (status === 'passed' && !r.passed80) return false
    if (status === 'in_progress' && (r.progressPct >= 100 || r.certified)) return false
    return true
  }), [report.data, q, course, cred, status])

  const courses = useMemo(() => Array.from(new Set((report.data || []).map(r => r.courseTitle))).sort(), [report.data])

  const exportReport = () => {
    const header = ['Learner', 'Email', 'Course', 'Credential Type', 'Last Studied', 'Progress %', 'Assessment Score', 'Passed 80%+', 'Certified']
    const body = rows.map(r => [
      r.learnerName,
      r.learnerEmail,
      r.courseTitle,
      credentialTypeLabel(r.credentialType),
      r.lastStudied || '',
      String(r.progressPct),
      r.assessmentScore == null ? '' : String(r.assessmentScore),
      r.passed80 ? 'Yes' : 'No',
      r.certified ? 'Yes' : 'No',
    ])
    downloadCsv('learner-progress-report.csv', [header, ...body])
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Learner Progress & Reports"
        sub="Track learner progress, 80%+ assessment outcomes, and credential status."
        actions={
          <Btn variant="ghost" onClick={exportReport} disabled={rows.length === 0}>
            <Download size={15} /> Export CSV
          </Btn>
        }
      />

      <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs text-[var(--muted)]">
        <Lock size={14} className="shrink-0 text-[var(--accent-text)]" />
        <span>Privacy enforced: private learner <code className="font-mono">reflection_notes</code> are never queried, displayed, or included in CSV exports.</span>
      </div>

      <Card title="Progress report">
        <div className="grid gap-2 md:grid-cols-5 mb-3">
          <div className="md:col-span-2 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search learner or course" className="pl-9" />
          </div>
          <Select value={course} onChange={e => setCourse(e.target.value)}>
            <option value="all">All courses</option>
            {courses.map(c => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={cred} onChange={e => setCred(e.target.value)}>
            <option value="all">All credentials</option>
            {(Object.entries(CREDENTIAL_TYPE_LABELS) as [string, string][]).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Select value={status} onChange={e => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="in_progress">In progress</option>
            <option value="passed">Passed (80%+)</option>
            <option value="certified">Certified</option>
          </Select>
        </div>
        {report.isLoading ? (
          <Loading />
        ) : report.isError ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <span>Could not load learner report.</span>
            <Btn variant="ghost" onClick={() => void report.refetch()}>Retry</Btn>
          </div>
        ) : rows.length === 0 ? (
          <Empty text="No learner progress rows match." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-[var(--muted)]">
                  <th className="py-2 pr-2">Learner</th>
                  <th className="pr-2">Course</th>
                  <th className="pr-2">Credential Type</th>
                  <th className="pr-2">Last Studied</th>
                  <th className="pr-2">Progress %</th>
                  <th className="pr-2">Assessment Score</th>
                  <th className="pr-2">Passed 80%+</th>
                  <th>Certified</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.learnerId}:${r.courseId}:${i}`} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-2">
                      <p className="font-medium text-[var(--ink)]">{r.learnerName}</p>
                      <p className="text-xs text-[var(--muted)]">{r.learnerEmail}</p>
                    </td>
                    <td className="py-2 pr-2">{r.courseTitle}</td>
                    <td className="py-2 pr-2"><Badge tone="slate">{credentialTypeLabel(r.credentialType)}</Badge></td>
                    <td className="py-2 pr-2 text-xs text-[var(--muted)]">{r.lastStudied ? fmtDateTime(r.lastStudied) : '—'}</td>
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 bg-[var(--surface-2)] rounded-full overflow-hidden">
                          <div className="h-full bg-[var(--accent)]" style={{ width: `${r.progressPct}%` }} />
                        </div>
                        <span className="text-xs">{r.progressPct}%</span>
                      </div>
                    </td>
                    <td className="py-2 pr-2">{r.assessmentScore == null ? '—' : `${r.assessmentScore}%`}</td>
                    <td className="py-2 pr-2">{r.passed80 ? <Badge tone="green">80%+</Badge> : <Badge tone="slate">No</Badge>}</td>
                    <td className="py-2">{r.certified ? <Badge tone="green">Certified</Badge> : <Badge tone="amber">Not yet</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
