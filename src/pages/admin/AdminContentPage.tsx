import { useMemo, useState } from 'react'
import {
  useAnnouncements, useDeleteAnnouncement, useDeleteNews, useNews, useSaveAnnouncement, useSaveNews,
} from '../../lib/admin/hooks'
import type { AnnouncementRow, NewsRow } from '../../lib/admin/store'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, Tabs, Textarea, downloadCsv, fmtDate } from './adminUi'

const targets = ['all', 'Certificate', 'Diploma', 'Bachelor', 'Master', 'Doctoral', 'Professional', 'Distance students']
const PAGE_SIZE = 10

type AnnDraft = Omit<AnnouncementRow, 'id'> & { id?: string }
type NewsDraft = Omit<NewsRow, 'id' | 'slug'> & { id?: string }

const blankAnn = (): AnnDraft => ({ title: '', body: '', target: 'all', pinned: false, published: false, at: new Date().toISOString() })
const blankNews = (): NewsDraft => ({ title: '', body: '', category: 'Admissions', published: false, pinned: false, at: new Date().toISOString(), isSample: false })

export function AdminContentPage() {
  const [tab, setTab] = useState('announcements')

  const announcements = useAnnouncements()
  const saveAnn = useSaveAnnouncement()
  const delAnn = useDeleteAnnouncement()

  const news = useNews()
  const saveNewsItem = useSaveNews()
  const delNews = useDeleteNews()

  const [ann, setAnn] = useState<AnnDraft | null>(null)
  const [post, setPost] = useState<NewsDraft | null>(null)

  // List controls (shared across both tabs)
  const [q, setQ] = useState('')
  const [stateFilter, setStateFilter] = useState('all')
  const [sortKey, setSortKey] = useState<'newest' | 'oldest' | 'title'>('newest')
  const [page, setPage] = useState(0)

  const annRows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (announcements.data ?? []).filter((a) => {
      if (stateFilter !== 'all' && (stateFilter === 'published' ? !a.published : a.published)) return false
      if (!needle) return true
      return [a.title, a.body, a.target].some((v) => String(v).toLowerCase().includes(needle))
    })
    return [...list].sort((a, b) =>
      sortKey === 'title' ? a.title.localeCompare(b.title)
        : sortKey === 'oldest' ? a.at.localeCompare(b.at)
          : b.at.localeCompare(a.at))
  }, [announcements.data, q, stateFilter, sortKey])

  const newsRows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (news.data ?? []).filter((n) => {
      if (stateFilter !== 'all' && (stateFilter === 'published' ? !n.published : n.published)) return false
      if (!needle) return true
      return [n.title, n.body, n.category, n.slug].some((v) => String(v).toLowerCase().includes(needle))
    })
    return [...list].sort((a, b) =>
      sortKey === 'title' ? a.title.localeCompare(b.title)
        : sortKey === 'oldest' ? a.at.localeCompare(b.at)
          : b.at.localeCompare(a.at))
  }, [news.data, q, stateFilter, sortKey])

  // Per-tab slices keep the row types separate (AnnouncementRow vs NewsRow).
  const paginate = <T,>(list: T[]) => {
    const pc = Math.max(1, Math.ceil(list.length / PAGE_SIZE))
    const sp = Math.min(page, pc - 1)
    return { items: list.slice(sp * PAGE_SIZE, sp * PAGE_SIZE + PAGE_SIZE), pageCount: pc, safePage: sp, total: list.length }
  }
  const annPage = paginate(annRows)
  const newsPage = paginate(newsRows)
  const current = tab === 'announcements' ? annPage : newsPage

  const exportCsv = () => {
    if (tab === 'announcements') {
      downloadCsv('cctsrc-announcements.csv', [
        ['Title', 'Body', 'Target', 'Pinned', 'Published', 'Date'],
        ...annRows.map((a) => [a.title, a.body, a.target, a.pinned ? 'yes' : 'no', a.published ? 'yes' : 'no', a.at]),
      ])
    } else {
      downloadCsv('cctsrc-news.csv', [
        ['Slug', 'Title', 'Category', 'Pinned', 'Published', 'Sample flag', 'Date'],
        ...newsRows.map((n) => [n.slug, n.title, n.category, n.pinned ? 'yes' : 'no', n.published ? 'yes' : 'no', n.isSample ? 'yes' : 'no', n.at]),
      ])
    }
  }

  const controls = (
    <div className="flex flex-wrap gap-2 items-center mb-3">
      <Input placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} className="max-w-[220px]" />
      <Select value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(0) }} className="max-w-[150px]" aria-label="Filter by state">
        <option value="all">All states</option>
        <option value="published">Published only</option>
        <option value="draft">Drafts only</option>
      </Select>
      <Select value={sortKey} onChange={(e) => { setSortKey(e.target.value as typeof sortKey); setPage(0) }} className="max-w-[150px]" aria-label="Sort">
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="title">Title A–Z</option>
      </Select>
      <span className="text-xs text-slate-500">{current.total} shown</span>
    </div>
  )

  const pager = current.total > PAGE_SIZE ? (
    <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
      <span>{current.safePage * PAGE_SIZE + 1}–{Math.min((current.safePage + 1) * PAGE_SIZE, current.total)} of {current.total}</span>
      <div className="flex gap-2">
        <Btn variant="ghost" disabled={current.safePage === 0} onClick={() => setPage(current.safePage - 1)}>Previous</Btn>
        <Btn variant="ghost" disabled={current.safePage >= current.pageCount - 1} onClick={() => setPage(current.safePage + 1)}>Next</Btn>
      </div>
    </div>
  ) : null

  const saveAnnouncement = () => {
    if (!ann || !ann.title.trim() || !ann.body.trim()) return
    saveAnn.mutate({ ...ann, at: ann.id ? ann.at : new Date().toISOString() }, { onSuccess: () => setAnn(null) })
  }

  const savePost = () => {
    if (!post || !post.title.trim() || !post.body.trim()) return
    saveNewsItem.mutate({ ...post, at: post.id ? post.at : new Date().toISOString() }, { onSuccess: () => setPost(null) })
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Announcements & News"
        sub="Publish notices for the portal and news posts for the public site. Drafts stay hidden until published; pinning moves an item to the top."
      />
      <Tabs
        tabs={[{ key: 'announcements', label: 'Announcements' }, { key: 'news', label: 'News posts' }]}
        active={tab}
        onChange={(k) => { setTab(k); setPage(0) }}
      />

      {tab === 'announcements' && (
        <div className="space-y-4">
          <Card title={ann ? (ann.id ? 'Edit announcement' : 'New announcement') : 'New announcement'}
            actions={ann ? <Btn variant="ghost" onClick={() => setAnn(null)}>Cancel</Btn> : <Btn onClick={() => setAnn(blankAnn())}>+ New announcement</Btn>}>
            {ann ? (
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Field label="Title"><Input value={ann.title} onChange={e => setAnn({ ...ann, title: e.target.value })} placeholder="Second semester registration opens" /></Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Body"><Textarea value={ann.body} onChange={e => setAnn({ ...ann, body: e.target.value })} placeholder="Details students need to know…" /></Field>
                </div>
                <Field label="Target audience">
                  <select className="w-full h-9 px-3 rounded-lg border border-[var(--border)] text-sm bg-[var(--surface)]" value={ann.target} onChange={e => setAnn({ ...ann, target: e.target.value })}>
                    {targets.map(t => <option key={t} value={t}>{t === 'all' ? 'Everyone' : t}</option>)}
                  </select>
                </Field>
                <div className="flex items-end gap-4 pb-1">
                  <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={ann.pinned} onChange={e => setAnn({ ...ann, pinned: e.target.checked })} /> Pinned</label>
                  <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={ann.published} onChange={e => setAnn({ ...ann, published: e.target.checked })} /> Published</label>
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <Btn onClick={saveAnnouncement} disabled={saveAnn.isPending}>{saveAnn.isPending ? 'Saving…' : 'Save announcement'}</Btn>
                </div>
                {saveAnn.isError && <p className="text-xs text-red-600 sm:col-span-2">Save failed.</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Create a targeted notice — it appears in the student portal for the selected audience once published.</p>
            )}
          </Card>

          <Card
            title="All announcements"
            actions={<Btn variant="ghost" onClick={exportCsv} disabled={!annRows.length}>Export CSV</Btn>}
          >
            {controls}
            {announcements.isLoading && <Loading />}
            {announcements.isError && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 flex items-center justify-between gap-3 mb-2"><span>Could not load announcements. Please try again.</span><Btn variant="ghost" onClick={() => announcements.refetch()}>Retry</Btn></div>}
            {!announcements.isLoading && !announcements.isError && !annRows.length && (
              <Empty text={(announcements.data ?? []).length ? 'No announcements match your filters.' : 'No announcements yet.'} />
            )}
            {!!annPage.items.length && (
              <ul className="divide-y divide-slate-100">
                {annPage.items.map(a => (
                  <li key={a.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--ink)]">
                        {a.pinned && <Badge tone="gold">Pinned</Badge>}{' '}
                        {a.published ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}{' '}
                        <span className="ml-1">{a.title}</span>
                      </p>
                      <p className="text-sm text-[var(--muted)] line-clamp-2">{a.body}</p>
                      <p className="text-xs text-slate-400 mt-0.5">Target: {a.target === 'all' ? 'Everyone' : a.target} · {fmtDate(a.at)}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Btn variant="ghost" onClick={() => setAnn(a)}>Edit</Btn>
                      <Btn variant="danger" onClick={() => {
                        if (window.confirm(`Delete announcement “${a.title}”?`)) delAnn.mutate(a.id)
                      }}>Delete</Btn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {pager}
          </Card>
        </div>
      )}

      {tab === 'news' && (
        <div className="space-y-4">
          <Card title={post ? (post.id ? 'Edit news post' : 'New news post') : 'New news post'}
            actions={post ? <Btn variant="ghost" onClick={() => setPost(null)}>Cancel</Btn> : <Btn onClick={() => setPost(blankNews())}>+ New post</Btn>}>
            {post ? (
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Field label="Title"><Input value={post.title} onChange={e => setPost({ ...post, title: e.target.value })} placeholder="Admissions open for upcoming programmes" /></Field>
                </div>
                <Field label="Category"><Input value={post.category} onChange={e => setPost({ ...post, category: e.target.value })} placeholder="Admissions" /></Field>
                <div className="flex items-end gap-4 pb-1">
                  <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={post.published} onChange={e => setPost({ ...post, published: e.target.checked })} /> Published</label>
                  <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={post.pinned} onChange={e => setPost({ ...post, pinned: e.target.checked })} /> Pinned</label>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Body"><Textarea value={post.body} onChange={e => setPost({ ...post, body: e.target.value })} rows={5} placeholder="Full article text shown on /news and the homepage." /></Field>
                </div>
                <label className="flex items-center gap-1.5 text-sm sm:col-span-2">
                  <input type="checkbox" checked={post.isSample} onChange={e => setPost({ ...post, isSample: e.target.checked })} />
                  <span>Sample content <span className="text-xs text-slate-500">(admin-only flag — never shown publicly)</span></span>
                </label>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <Btn onClick={savePost} disabled={saveNewsItem.isPending}>{saveNewsItem.isPending ? 'Saving…' : 'Save post'}</Btn>
                </div>
                {saveNewsItem.isError && <p className="text-xs text-red-600 sm:col-span-2">Save failed.</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">News posts appear on the public /news pages and in the homepage news section once published.</p>
            )}
          </Card>

          <Card
            title="All news posts"
            actions={<Btn variant="ghost" onClick={exportCsv} disabled={!newsRows.length}>Export CSV</Btn>}
          >
            {controls}
            {news.isLoading && <Loading />}
            {news.isError && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 flex items-center justify-between gap-3 mb-2"><span>Could not load news posts. Please try again.</span><Btn variant="ghost" onClick={() => news.refetch()}>Retry</Btn></div>}
            {!news.isLoading && !news.isError && !newsRows.length && (
              <Empty text={(news.data ?? []).length ? 'No posts match your filters.' : 'No news posts yet.'} />
            )}
            {!!newsPage.items.length && (
              <ul className="divide-y divide-slate-100">
                {newsPage.items.map(n => (
                  <li key={n.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--ink)]">
                        {n.pinned && <Badge tone="gold">Pinned</Badge>}{' '}
                        {n.published ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}{' '}
                        {n.isSample && <Badge tone="slate">Sample</Badge>}{' '}
                        <span className="ml-1">{n.title}</span>
                      </p>
                      <p className="text-sm text-[var(--muted)] line-clamp-2">{n.body}</p>
                      <p className="text-xs text-slate-400 mt-0.5">/{n.slug} · {n.category} · {fmtDate(n.at)}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Btn variant="ghost" onClick={() => setPost(n)}>Edit</Btn>
                      <Btn variant="danger" onClick={() => {
                        if (window.confirm(`Delete news post “${n.title}”?`)) delNews.mutate(n.id)
                      }}>Delete</Btn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {pager}
          </Card>
        </div>
      )}
    </div>
  )
}
