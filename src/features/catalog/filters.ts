import { courseMetadataDefaults } from '../../lib/courses/mapping'
import { coursePricing } from '../../lib/pricing'
import type { Course } from '../../types'
import { credentialTypeLabel } from '../../types'

export type CatalogFilters = {
  q: string
  cat: string
  level: string
  duration: string
  credential: string
  pathway: string
  /** Price filter: All | Free | Paid. */
  price: string
  sort: string
}

export const defaultCatalogFilters: CatalogFilters = {
  q: '', cat: 'All', level: 'All', duration: 'All', credential: 'All', pathway: 'All', price: 'All', sort: 'Popular',
}

export const STUDY_PATHWAYS: { id: string; label: string; description: string; categories: string[] }[] = [
  { id: 'world-religions', label: 'World Religions Foundations', description: 'Foundational introductions to major world traditions and their lived contexts.', categories: ['Christianity', 'Islam', 'Judaism', 'Hinduism', 'Buddhism', 'Sikhism', 'Religious Studies', 'Comparative Studies'] },
  { id: 'eastern-traditions', label: 'Eastern Traditions', description: 'Hindu, Buddhist, Sikh, and related traditions explored with care and context.', categories: ['Hinduism', 'Buddhism', 'Sikhism'] },
  { id: 'indigenous-african', label: 'Indigenous & African Traditions', description: 'African Traditional Religions and Indigenous traditions studied respectfully.', categories: ['African Traditional Religions', 'Indigenous Traditions', 'African/Yoruba Traditional Education'] },
  { id: 'interfaith-ethics', label: 'Comparative Interfaith Ethics', description: 'Shared ethical questions, dialogue, and respectful cross-tradition understanding.', categories: ['Comparative Interfaith Ethics', 'Comparative Studies', 'Theological Studies'] },
]

/** Pure catalog filter/sort used by the UI and unit tests. */
export function filterCourses(courses: Course[], f: CatalogFilters): Course[] {
  const term = f.q.trim().toLowerCase()
  const list = courses.filter(c => {
    const hay = `${c.title} ${c.subtitle} ${c.description || ''} ${c.instructor} ${(c.outcomes || []).join(' ')} ${(c.tags || []).join(' ')}`.toLowerCase()
    if (term && !hay.includes(term)) return false
    if (f.cat !== 'All' && c.category !== f.cat) return false
    if (f.level !== 'All' && c.level !== f.level) return false
    if (f.credential !== 'All') {
      if (credentialTypeLabel(c.credentialType) !== f.credential) return false
    }
    if (f.duration !== 'All') {
      const h = courseMetadataDefaults(c).estimatedHours
      if (f.duration === 'Under 2h' && h >= 2) return false
      if (f.duration === '2-5h' && (h < 2 || h > 5)) return false
      if (f.duration === '5h+' && h <= 5) return false
    }
    if (f.pathway && f.pathway !== 'All') {
      const p = STUDY_PATHWAYS.find(x => x.id === f.pathway)
      if (p && !p.categories.includes(c.category)) return false
    }
    if (f.price && f.price !== 'All') {
      const paid = coursePricing(c).isPaid
      if (f.price === 'Free' && paid) return false
      if (f.price === 'Paid' && !paid) return false
    }
    return true
  })
  return [...list].sort((a, b) => {
    if (f.sort === 'Newest') return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    return (b.popularity || 0) - (a.popularity || 0)
  })
}
