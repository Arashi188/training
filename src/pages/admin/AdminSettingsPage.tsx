import { useEffect, useState } from 'react'
import { useDeletePronunciation, usePronunciations, useSavePronunciation, useSaveSettings, useSettings } from '../../lib/admin/hooks'
import type { PronunciationRow, SiteSettings } from '../../lib/admin/store'
import { formatStudentId } from '../../lib/admissions'
import { Btn, Card, Empty, Field, Input, Loading, PageTitle, Textarea } from './adminUi'

export function AdminSettingsPage() {
  const settings = useSettings()
  const save = useSaveSettings()
  const pronunciations = usePronunciations()
  const savePron = useSavePronunciation()
  const deletePron = useDeletePronunciation()

  const [bar, setBar] = useState('')
  const [email, setEmail] = useState('')
  const [feeYear, setFeeYear] = useState('')
  const [yearError, setYearError] = useState('')
  const [idFormat, setIdFormat] = useState('CCT/{YYYY}/{SEQ}')
  const [idError, setIdError] = useState('')
  const [faq, setFaq] = useState<SiteSettings['faq']>([])
  const [pronDraft, setPronDraft] = useState<Partial<PronunciationRow> & { term: string; phonetic: string }>({ term: '', phonetic: '', language: '', notes: '' })
  const [editingPronId, setEditingPronId] = useState<string | null>(null)
  const [pronError, setPronError] = useState('')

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

  const resetPron = () => {
    setPronDraft({ term: '', phonetic: '', language: '', notes: '' })
    setEditingPronId(null)
    setPronError('')
  }
  const savePronunciation = () => {
    const term = (pronDraft.term || '').trim()
    const phonetic = (pronDraft.phonetic || '').trim()
    if (!term || !phonetic) { setPronError('Enter both the term and its phonetic respelling.'); return }
    setPronError('')
    savePron.mutate({ id: editingPronId || undefined, term, phonetic, language: pronDraft.language || undefined, notes: pronDraft.notes || undefined }, { onSuccess: resetPron })
  }
  const editPron = (row: PronunciationRow) => {
    setEditingPronId(row.id)
    setPronDraft({ term: row.term, phonetic: row.phonetic, language: row.language || '', notes: row.notes || '' })
    setPronError('')
  }
  const removePron = (row: PronunciationRow) => {
    if (!confirm(`Delete pronunciation override for "${row.term}"?`)) return
    deletePron.mutate(row.id)
    if (editingPronId === row.id) resetPron()
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Settings"
        sub="Site-wide content: the announcement bar, contact email, the fee-schedule year, and the FAQ entries used on /faq."
      />
      {settings.isLoading && <Loading />}
      {settings.isError && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 flex items-center justify-between gap-3"><span>Could not load settings. Please try again.</span><Btn variant="ghost" onClick={() => settings.refetch()}>Retry</Btn></div>}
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
                Preview: <span className="font-mono text-[var(--muted)]">{formatStudentId(idFormat, 7)}</span>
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
            <div key={i} className="border border-[var(--border)] rounded-lg p-3 space-y-2">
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

      <Card
        title={`Pronunciation dictionary overrides (${pronunciations.data?.length ?? 0})`}
        actions={<Btn variant="ghost" onClick={resetPron}>{editingPronId ? 'Cancel edit' : 'Clear'}</Btn>}
      >
        <p className="text-sm text-[var(--muted)] mb-3">Read-aloud uses a built-in dictionary for Hebrew, Greek, Arabic, and Yoruba terms, then applies these overrides. Add a term (matched case-insensitively) and a phonetic respelling to control how it is spoken.</p>
        <div className="grid sm:grid-cols-2 gap-3 mb-3">
          <Field label="Term">
            <Input value={pronDraft.term} onChange={e => setPronDraft({ ...pronDraft, term: e.target.value })} placeholder="e.g. Torah or John 3:16 context term" />
          </Field>
          <Field label="Phonetic respelling">
            <Input value={pronDraft.phonetic} onChange={e => setPronDraft({ ...pronDraft, phonetic: e.target.value })} placeholder="e.g. TOH-rah" />
          </Field>
          <Field label="Language (optional)">
            <Input value={pronDraft.language || ''} onChange={e => setPronDraft({ ...pronDraft, language: e.target.value })} placeholder="Hebrew, Greek, Arabic, Yoruba…" />
          </Field>
          <Field label="Notes (optional)">
            <Input value={pronDraft.notes || ''} onChange={e => setPronDraft({ ...pronDraft, notes: e.target.value })} placeholder="Internal note" />
          </Field>
        </div>
        {pronError && <p className="text-xs text-red-600 mb-2">{pronError}</p>}
        {(savePron.isError || deletePron.isError) && <p className="text-xs text-red-600 mb-2">Could not save pronunciation. Check your role/permissions and try again.</p>}
        <div className="flex justify-end mb-4">
          <Btn onClick={savePronunciation} disabled={savePron.isPending}>{savePron.isPending ? 'Saving…' : editingPronId ? 'Update pronunciation' : 'Add pronunciation'}</Btn>
        </div>
        {pronunciations.isLoading && <Loading />}
        {!pronunciations.isLoading && !(pronunciations.data?.length) && <Empty text="No pronunciation overrides yet. Built-in dictionary pronunciations still apply." />}
        {!!pronunciations.data?.length && (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3 font-medium">Term</th>
                  <th className="py-2 pr-3 font-medium">Phonetic</th>
                  <th className="py-2 pr-3 font-medium">Language</th>
                  <th className="py-2 pr-3 font-medium">Notes</th>
                  <th className="py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pronunciations.data.map(row => (
                  <tr key={row.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium text-[var(--ink)]">{row.term}</td>
                    <td className="py-2 pr-3 text-[var(--muted)]">{row.phonetic}</td>
                    <td className="py-2 pr-3 text-[var(--muted)]">{row.language || '—'}</td>
                    <td className="py-2 pr-3 text-[var(--muted)]">{row.notes || '—'}</td>
                    <td className="py-2">
                      <div className="flex gap-2">
                        <Btn variant="ghost" onClick={() => editPron(row)}>Edit</Btn>
                        <Btn variant="danger" onClick={() => removePron(row)} disabled={deletePron.isPending}>Delete</Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Other settings">
        <ul className="list-disc pl-5 text-[var(--muted)] space-y-1 text-xs">
          <li>Branding, colours and fonts live in <code>src/config/brand.ts</code> (deploy-time change).</li>
          <li>Official Notice wording is set in <code>brand.officialNotice</code> and appended to every programme/apply flow.</li>
          <li>Payments remain demo-only; no gateway is configured (by design).</li>
        </ul>
      </Card>
    </div>
  )
}
