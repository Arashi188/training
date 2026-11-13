import { useEffect, useState } from 'react'
import { useSaveSettings, useSettings } from '../../lib/admin/hooks'
import type { SiteSettings } from '../../lib/admin/store'
import { formatStudentId } from '../../lib/admissions'
import { Btn, Card, Empty, Field, Input, Loading, PageTitle, Textarea } from './adminUi'

export function AdminSettingsPage() {
  const settings = useSettings()
  const save = useSaveSettings()

  const [bar, setBar] = useState('')
  const [email, setEmail] = useState('')
  const [feeYear, setFeeYear] = useState('')
  const [yearError, setYearError] = useState('')
  const [idFormat, setIdFormat] = useState('CCT/{YYYY}/{SEQ}')
  const [idError, setIdError] = useState('')
  const [faq, setFaq] = useState<SiteSettings['faq']>([])

  useEffect(() => {
    if (settings.data) {
      setBar(settings.data.announcementBar)
      setEmail(settings.data.contactEmail)
      setFeeYear(String(settings.data.feeScheduleYear))
      setIdFormat(settings.data.studentIdFormat || 'CCT/{YYYY}/{SEQ}')
      setFaq(settings.data.faq)
    }
  }, [settings.data])

  const saveGeneral = () => {
    const year = Number(feeYear)
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setYearError('Enter a valid fee-schedule year (e.g. 2026).')
      return
    }
    setYearError('')
    const fmt = idFormat.trim()
    if (!fmt) {
      setIdError('Enter a student ID format — use {YYYY} for the year and {SEQ} for the sequence number.')
      return
    }
    if (!fmt.includes('{SEQ}')) {
      setIdError('The format must include {SEQ} so IDs never repeat.')
      return
    }
    setIdError('')
    save.mutate({
      announcementBar: bar.trim(), contactEmail: email.trim(),
      feeScheduleYear: year, studentIdFormat: fmt,
    })
  }
  const saveFaq = () => save.mutate({ faq })

  return (
    <div className="space-y-4">
      <PageTitle
        title="Settings"
        sub="Site-wide content: the announcement bar, contact email, the fee-schedule year, and the FAQ entries used on /faq."
      />
      {settings.isLoading && <Loading />}
      {save.isError && <p className="text-xs text-red-600">Save failed.</p>}

      <Card
        title="General"
        actions={<Btn onClick={saveGeneral} disabled={save.isPending || !settings.data}>{save.isPending ? 'Saving…' : 'Save'}</Btn>}
      >
        <div className="space-y-3">
          <Field label="Announcement bar text (leave empty to hide the bar)">
            <Textarea value={bar} onChange={e => setBar(e.target.value)} rows={2}
              placeholder="Admissions open for Certificate, Diploma, Bachelor, Master, and PhD programmes." />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Contact email (shown on the contact page and footer)">
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admission.cctsrc@gmail.com" />
            </Field>
            <Field label="Fee-schedule year (labels the §3.5 fees table)">
              <Input
                inputMode="numeric"
                value={feeYear}
                onChange={(e) => { setFeeYear(e.target.value); setYearError('') }}
                placeholder="2026"
              />
            </Field>
          </div>
          {yearError && <p className="text-xs text-red-600">{yearError}</p>}
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Student ID format (used by Admit)">
              <Input
                value={idFormat}
                onChange={(e) => { setIdFormat(e.target.value); setIdError('') }}
                placeholder="CCT/{YYYY}/{SEQ}"
              />
            </Field>
            <div className="self-end">
              <p className="text-xs text-slate-500">
                Preview: <span className="font-mono text-slate-700">{formatStudentId(idFormat, 7)}</span>
                {' '}— {'{YYYY}'} is the admission year, {'{SEQ}'} the next sequence number.
              </p>
            </div>
          </div>
          {idError && <p className="text-xs text-red-600">{idError}</p>}
        </div>
      </Card>

      <Card
        title={`FAQ entries (${faq.length})`}
        actions={
          <>
            <Btn variant="ghost" onClick={() => setFaq([...faq, { q: '', a: '' }])}>+ Add question</Btn>
            <Btn onClick={saveFaq} disabled={save.isPending || !settings.data}>Save FAQ</Btn>
          </>
        }
      >
        {!faq.length && <Empty text="No FAQ entries yet — add the first question." />}
        <div className="space-y-4">
          {faq.map((item, i) => (
            <div key={i} className="border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">#{i + 1}</span>
                <Btn variant="danger" onClick={() => setFaq(faq.filter((_, j) => j !== i))}>Remove</Btn>
              </div>
              <Field label="Question">
                <Input value={item.q} onChange={e => setFaq(faq.map((f, j) => (j === i ? { ...f, q: e.target.value } : f)))} />
              </Field>
              <Field label="Answer">
                <Textarea value={item.a} onChange={e => setFaq(faq.map((f, j) => (j === i ? { ...f, a: e.target.value } : f)))} rows={3} />
              </Field>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Other settings">
        <ul className="list-disc pl-5 text-slate-600 space-y-1 text-xs">
          <li>Branding, colours and fonts live in <code>src/config/brand.ts</code> (deploy-time change).</li>
          <li>Official Notice wording is set in <code>brand.officialNotice</code> and appended to every programme/apply flow.</li>
          <li>Payments remain demo-only; no gateway is configured (by design).</li>
        </ul>
      </Card>
    </div>
  )
}
