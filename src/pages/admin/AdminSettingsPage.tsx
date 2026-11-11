import { useEffect, useState } from 'react'
import { useSaveSettings, useSettings } from '../../lib/admin/hooks'
import type { SiteSettings } from '../../lib/admin/store'
import { Btn, Card, Empty, Field, Input, Loading, PageTitle, Textarea } from './adminUi'

export function AdminSettingsPage() {
  const settings = useSettings()
  const save = useSaveSettings()

  const [bar, setBar] = useState('')
  const [email, setEmail] = useState('')
  const [faq, setFaq] = useState<SiteSettings['faq']>([])

  useEffect(() => {
    if (settings.data) {
      setBar(settings.data.announcementBar)
      setEmail(settings.data.contactEmail)
      setFaq(settings.data.faq)
    }
  }, [settings.data])

  const saveGeneral = () => save.mutate({ announcementBar: bar.trim(), contactEmail: email.trim() })
  const saveFaq = () => save.mutate({ faq })

  return (
    <div className="space-y-4">
      <PageTitle
        title="Settings"
        sub="Site-wide content: the announcement bar shown at the top of every public page, the contact email, and the FAQ entries used on /faq."
      />
      {settings.isLoading && <Loading />}
      {save.isError && <p className="text-xs text-red-600">Save failed.</p>}

      <Card
        title="Announcement bar & contact"
        actions={<Btn onClick={saveGeneral} disabled={save.isPending || !settings.data}>{save.isPending ? 'Saving…' : 'Save'}</Btn>}
      >
        <div className="space-y-3">
          <Field label="Announcement bar text (leave empty to hide the bar)">
            <Textarea value={bar} onChange={e => setBar(e.target.value)} rows={2}
              placeholder="Admissions open for Certificate, Diploma, Bachelor, Master, and PhD programmes." />
          </Field>
          <Field label="Contact email (shown on the contact page and footer)">
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admission.cctsrc@gmail.com" />
          </Field>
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
