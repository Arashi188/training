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
  const [sortKey, setSortKey] = useState<'newest' | 'oldest' | 'sender'>('newest')
  const [page, setPage] = useState(0)
  const PAGE_SIZE = 10

  const rows = useMemo(() => {
    const all = messages.data ?? []
    const needle = q.trim().toLowerCase()
    const list = all.filter(m => {
      if (filter !== 'all' && m.status !== filter) return false
      if (!needle) return true
      return [m.name, m.email, m.subject, m.body].some(v => String(v || '').toLowerCase().includes(needle))
    })
    return [...list].sort((a, b) =>
      sortKey === 'sender' ? (a.name || a.email).localeCompare(b.name || b.email)
        : sortKey === 'oldest' ? a.at.localeCompare(b.at)
          : b.at.localeCompare(a.at))
  }, [messages.data, filter, q, sortKey])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const exportAll = () => {
    downloadCsv('cctsrc-inbox.csv', [
      ['Type', 'Status', 'Name', 'Email', 'Subject', 'Body', 'Received'],
      ...rows.map(m => [m.type, m.status, m.name || '', m.email, m.subject || '', m.body, m.at]),
    ])
  }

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
        actions={<>
          <Btn variant="ghost" onClick={exportAll} disabled={!rows.length}>Export CSV</Btn>
          <Btn variant="ghost" onClick={exportNewsletters} disabled={!counts.all}>Export newsletter signups</Btn>
        </>}
      />
      <Tabs
        tabs={[
          { key: 'all', label: `All (${counts.all})` },
          { key: 'new', label: `New (${counts.new})` },
          { key: 'archived', label: `Archived (${counts.archived})` },
        ]}
        active={filter}
        onChange={(k) => { setFilter(k); setPage(0) }}
      />
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search sender, subject, text…" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} className="max-w-sm" />
          <select
            className="h-9 px-3 rounded-lg border border-[var(--border)] text-sm bg-[var(--surface)]"
            value={sortKey}
            onChange={(e) => { setSortKey(e.target.value as typeof sortKey); setPage(0) }}
            aria-label="Sort messages"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="sender">Sender A–Z</option>
          </select>
          <span className="text-xs text-slate-500">{rows.length} shown</span>
        </div>
      </Card>

      <Card title="Messages">
        {messages.isLoading && <Loading />}
        {messages.isError && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 flex items-center justify-between gap-3"><span>Could not load messages. Please try again.</span><Btn variant="ghost" onClick={() => messages.refetch()}>Retry</Btn></div>}
                {!messages.isLoading && !messages.isError && !rows.length && <Empty text={filter === 'new' ? 'No new messages — the queue is clear.' : 'No messages match this filter.'} />}
        {!!rows.length && (
          <ul className="divide-y divide-slate-100">
            {pageRows.map(m => (
              <li key={m.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-[var(--ink)]">
                    <Badge tone={typeTone[m.type] || 'slate'}>{m.type}</Badge>{' '}
                    {m.status === 'new' ? <Badge tone="amber">New</Badge> : <Badge>Archived</Badge>}{' '}
                    <span className="ml-1">{m.subject || (m.type === 'newsletter' ? 'Newsletter signup' : '(no subject)')}</span>
                  </p>
                  <span className="text-xs text-slate-400">{fmtDateTime(m.at)}</span>
                </div>
                <p className="text-sm text-[var(--muted)]">
                  From <span className="font-medium text-[var(--muted)]">{m.name || '—'}</span>{' '}
                  <a className="text-[var(--accent-text)] underline" href={`mailto:${m.email}`}>{m.email}</a>
                </p>
                <p className="text-sm text-[var(--muted)] whitespace-pre-line">{m.body}</p>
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
        {rows.length > PAGE_SIZE && (
          <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
            <span>{safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, rows.length)} of {rows.length}</span>
            <div className="flex gap-2">
              <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
              <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
