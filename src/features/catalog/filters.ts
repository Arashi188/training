import { courseMetadataDefaults } from '../../lib/courses/mapping'
import type { Course } from '../../types'

export type CatalogFilters = {
  q: string
  cat: string
  level: string
  price: string
  duration: string
  credential: string
  sort: string
}

export const defaultCatalogFilters: CatalogFilters = {
  q: '', cat: 'All', level: 'All', price: 'All', duration: 'All', credential: 'All', sort: 'Popular',
}

/** Pure catalog filter/sort used by the UI and unit tests. */
export function filterCourses(courses: Course[], f: CatalogFilters): Course[] {
  const term = f.q.trim().toLowerCase()
  const list = courses.filter(c => {
    const hay = `${c.title} ${c.subtitle} ${c.instructor} ${(c.tags || []).join(' ')}`.toLowerCase()
    if (term && !hay.includes(term)) return false
    if (f.cat !== 'All' && c.category !== f.cat) return false
    if (f.level !== 'All' && c.level !== f.level) return false
    if (f.price === 'Free' && c.priceNGN !== 0) return false
    if (f.price === 'Paid' && c.priceNGN === 0) return false
    if (f.credential !== 'All') {
      const cred = c.credentialType === 'diploma' ? 'Diploma' : 'Certificate'
      if (cred !== f.credential) return false
    }
    if (f.duration !== 'All') {
      const h = courseMetadataDefaults(c).estimatedHours
      if (f.duration === 'Under 2h' && h >= 2) return false
      if (f.duration === '2-5h' && (h < 2 || h > 5)) return false
      if (f.duration === '5h+' && h <= 5) return false
    }
    return true
  })
  return [...list].sort((a, b) => {
    if (f.sort === 'Newest') return String(b.createdAt).localeCompare(String(a.createdAt))
    if (f.sort === 'Price low→high') return a.priceNGN - b.priceNGN
    if (f.sort === 'Price high→low') return b.priceNGN - a.priceNGN
    return (b.popularity || 0) - (a.popularity || 0)
  })
}
