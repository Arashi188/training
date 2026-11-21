import { useEffect } from 'react'
import { brand } from '../config/brand'

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.content = content
}

export function useTitle(title: string, description?: string) {
  useEffect(() => {
    const full = title ? `${title} · ${brand.shortName}` : brand.shortName
    document.title = full
    const desc = description || brand.tagline
    upsertMeta('name', 'description', desc)
    upsertMeta('property', 'og:title', full)
    upsertMeta('property', 'og:description', desc)
    upsertMeta('property', 'og:type', 'website')
  }, [title, description])
}

export function useJsonLd(id: string, data: Record<string, unknown> | null) {
  useEffect(() => {
    const elId = `jsonld-${id}`
    const prev = document.getElementById(elId) as HTMLScriptElement | null
    if (!data) { prev?.remove(); return }
    const el = prev || document.createElement('script')
    el.id = elId
    el.type = 'application/ld+json'
    el.text = JSON.stringify(data)
    if (!prev) document.head.appendChild(el)
    return () => { document.getElementById(elId)?.remove() }
  }, [id, data])
}
