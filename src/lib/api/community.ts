import { supabase } from '../supabase/client'

export type CommunityItem = {
  id: string
  title: string
  excerpt: string
  body?: string
  publishedAt: string | null
  kind: 'webinar' | 'blog' | 'story'
  href?: string
}

const FALLBACK_WEBINARS: CommunityItem[] = [
  {
    id: 'webinar-dialogue',
    kind: 'webinar',
    title: 'Respectful Interfaith Dialogue in Practice',
    excerpt: 'A guided conversation on listening well across traditions, with practical facilitation principles for learning communities.',
    publishedAt: null,
  },
  {
    id: 'webinar-scripture',
    kind: 'webinar',
    title: 'Reading Sacred Texts with Care',
    excerpt: 'An introductory webinar on approaching sacred texts with context, humility, and academic rigor.',
    publishedAt: null,
  },
]

export async function fetchCommunityItems(kind: 'webinars' | 'blog' | 'stories'): Promise<CommunityItem[]> {
  if (kind === 'webinars') {
    if (!supabase) return FALLBACK_WEBINARS
    try {
      const { data } = await supabase.from('site_settings').select('value').eq('key', 'community_webinars').maybeSingle()
      const raw = (data as any)?.value
      const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
      const mapped = arr.map((w: any, i: number) => ({
        id: String(w.id || `webinar-${i}`),
        kind: 'webinar' as const,
        title: String(w.title || 'Webinar'),
        excerpt: String(w.excerpt || w.description || ''),
        body: String(w.body || ''),
        publishedAt: w.publishedAt || w.date || null,
        href: w.href ? String(w.href) : undefined,
      })).filter((w: CommunityItem) => w.title)
      return mapped.length ? mapped : FALLBACK_WEBINARS
    } catch {
      return FALLBACK_WEBINARS
    }
  }

  if (!supabase) return []
  const tag = kind === 'stories' ? 'graduate-story' : 'blog'
  const { data, error } = await supabase
    .from('news_posts')
    .select('id,slug,title,excerpt,body,published_at,created_at,tags,is_published')
    .eq('is_published', true)
    .order('published_at', { ascending: false })
    .limit(24)
  if (error) throw error
  const rows = (data || []) as any[]
  const filtered = rows.filter(r => {
    const tags = Array.isArray(r.tags) ? r.tags.map((t: any) => String(t).toLowerCase()) : []
    if (tags.includes(tag)) return true
    if (kind === 'blog') return !tags.includes('graduate-story')
    return false
  })
  return filtered.map(r => ({
    id: String(r.id),
    kind: kind === 'stories' ? 'story' : 'blog',
    title: String(r.title || ''),
    excerpt: String(r.excerpt || ''),
    body: String(r.body || ''),
    publishedAt: r.published_at || r.created_at || null,
    href: `/community/${kind === 'stories' ? 'stories' : 'blog'}?post=${encodeURIComponent(r.slug || r.id)}`,
  }))
}