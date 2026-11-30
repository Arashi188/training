import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, BookOpenText, GraduationCap } from 'lucide-react'
import { useTitle } from '../lib/titles'
import { fetchCommunityItems, type CommunityItem } from '../lib/api/community'

const META = {
  webinars: {
    title: 'Webinars',
    description: 'Live and upcoming learning sessions that support respectful interfaith understanding and study practice.',
    icon: CalendarDays,
  },
  blog: {
    title: 'Blog',
    description: 'Articles, reflections, and learning resources from across world religions and interfaith studies.',
    icon: BookOpenText,
  },
  stories: {
    title: 'Graduate Stories',
    description: 'Learner experiences that highlight growth, service, and respectful engagement across traditions.',
    icon: GraduationCap,
  },
} as const

export default function CommunityPage({ kind }: { kind: 'webinars' | 'blog' | 'stories' }) {
  const meta = META[kind]
  useTitle(meta.title)
  const [items, setItems] = useState<CommunityItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchCommunityItems(kind).then(rows => { if (!cancelled) setItems(rows) }).catch(() => { if (!cancelled) setItems([]) }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [kind])

  const Icon = meta.icon
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap gap-2">
        {(['webinars', 'blog', 'stories'] as const).map(k => (
          <Link key={k} to={`/community/${k}`} className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium ${k === kind ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-2)]'}`}>
            {META[k].title}
          </Link>
        ))}
      </div>
      <div className="mb-8 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Community</p>
        <h1 className="font-display mt-2 flex items-center gap-3 text-3xl font-semibold text-[var(--ink)] sm:text-4xl"><Icon size={30} /> {meta.title}</h1>
        <p className="mt-3 text-[var(--muted)]">{meta.description}</p>
      </div>

      {loading ? <p className="text-[var(--muted)]">Loading…</p> : items.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <h2 className="text-lg font-semibold text-[var(--ink)]">Content coming soon</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">New {meta.title.toLowerCase()} will appear here as they are published.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map(item => (
            <article key={item.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : 'Featured'}</p>
              <h2 className="mt-2 text-xl font-semibold text-[var(--ink)]">{item.title}</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">{item.excerpt}</p>
              {item.href && <a href={item.href} className="mt-4 inline-flex text-sm font-medium text-[var(--accent-text)] hover:underline">Read more</a>}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}