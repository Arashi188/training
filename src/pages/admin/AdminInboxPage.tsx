import { useMemo, useState } from 'react'
import { useDeleteMessage, useMessages, useSetMessageStatus } from '../../lib/admin/hooks'
import { Badge, Btn, Card, Empty, Input, Loading, PageTitle, Tabs, downloadCsv, fmtDateTime } from './adminUi'

const typeTone: Record<string, string> = { contact: 'navy', partner: 'gold', newsletter: 'slate' }

export function AdminInboxPage() {
  const messages = useMessages()
  const setStatus = useSetMessageStatus()
  const del = useDeleteMessage()
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')

  const rows = useMemo(() => {
    const all = messages.data ?? []
    const needle = q.trim().toLowerCase()
    return all.filter(m => {
      if (filter !== 'all' && m.status !== filter) return false
      if (!needle) return true
      return [m.name, m.email, m.subject, m.body].some(v => String(v || '').toLowerCase().includes(needle))
    })
  }, [messages.data, filter, q])

  const exportNewsletters = () => {
    const signups = (messages.data ?? []).filter(m => m.type === 'newsletter')
    downloadCsv('cctsrc-newsletter-signups.csv', [
      ['Email', 'Name', 'Signed up'],
      ...signups.map(m => [m.email, m.name || '', m.at]),
    ])
  }

  const counts = {
    all: (messages.data ?? []).length,
    new: (messages.data ?? []).filter(m => m.status === 'new').length,
    archived: (messages.data ?? []).filter(m => m.status === 'archived').length,
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Inbox"
        sub="Messages from the contact, partnership and newsletter forms. Reply directly by email; archive keeps the record without cluttering the queue."
        actions={<Btn variant="ghost" onClick={exportNewsletters} disabled={!counts.all}>Export newsletter signups</Btn>}
      />
      <Tabs
        tabs={[
          { key: 'all', label: `All (${counts.all})` },
          { key: 'new', label: `New (${counts.new})` },
          { key: 'archived', label: `Archived (${counts.archived})` },
        ]}
        active={filter}
        onChange={setFilter}
      />
      <Card>
        <Input placeholder="Search sender, subject, text…" value={q} onChange={e => setQ(e.target.value)} className="max-w-sm" />
      </Card>

      <Card title="Messages">
        {messages.isLoading && <Loading />}
        {!messages.isLoading && !rows.length && <Empty text={filter === 'new' ? 'No new messages — the queue is clear.' : 'No messages match this filter.'} />}
        {!!rows.length && (
          <ul className="divide-y divide-slate-100">
            {rows.map(m => (
              <li key={m.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-slate-900">
                    <Badge tone={typeTone[m.type] || 'slate'}>{m.type}</Badge>{' '}
                    {m.status === 'new' ? <Badge tone="amber">New</Badge> : <Badge>Archived</Badge>}{' '}
                    <span className="ml-1">{m.subject || (m.type === 'newsletter' ? 'Newsletter signup' : '(no subject)')}</span>
                  </p>
                  <span className="text-xs text-slate-400">{fmtDateTime(m.at)}</span>
                </div>
                <p className="text-sm text-slate-600">
                  From <span className="font-medium text-slate-700">{m.name || '—'}</span>{' '}
                  <a className="text-indigo-700 underline" href={`mailto:${m.email}`}>{m.email}</a>
                </p>
                <p className="text-sm text-slate-700 whitespace-pre-line">{m.body}</p>
                <div className="flex gap-2 pt-1">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent(m.subject || 'Re: your message to CCTSRC')}`}>
                    <Btn variant="ghost">Reply</Btn>
                  </a>
                  <Btn variant="ghost" onClick={() => setStatus.mutate({ id: m.id, status: m.status === 'new' ? 'archived' : 'new' })}>
                    {m.status === 'new' ? 'Archive' : 'Restore'}
                  </Btn>
                  <Btn variant="danger" onClick={() => {
                    if (window.confirm('Delete this message? This cannot be undone.')) del.mutate(m.id)
                  }}>Delete</Btn>
                </div>
              </li>
            ))}
          </ul>
        )}
        {(setStatus.isError || del.isError) && <p className="text-xs text-red-600 mt-2">Action failed.</p>}
      </Card>
    </div>
  )
}
