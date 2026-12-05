import type { Course } from '../../types'
import { credentialTypeLabel, normalizeCredentialType } from '../../types'
import { courseMetadataDefaults } from '../../lib/courses/mapping'
import { STUDY_PATHWAYS, type CatalogFilters } from './filters'

const CREDENTIAL_TERMS: { term: RegExp; value: string }[] = [
  { term: /(phd|doctor)/, value: 'PhD Track' },
  { term: /(master)/, value: "Master's Track" },
  { term: /(bachelor)/, value: "Bachelor's Track" },
  { term: /(diploma)/, value: 'Diploma' },
  { term: /(certificate)/, value: 'Certificate' },
]

export function suggestCatalogFilters(prompt: string): Partial<CatalogFilters> {
  const q = prompt.toLowerCase()
  const next: Partial<CatalogFilters> = {}
  for (const c of CREDENTIAL_TERMS) { if (c.term.test(q)) { next.credential = c.value; break } }
  if (/(beginner|intro|foundation|start)/.test(q)) next.level = 'Beginner'
  if (/(intermediate)/.test(q)) next.level = 'Intermediate'
  if (/(advanced)/.test(q)) next.level = 'Advanced'
  if (/(under 2|short|quick|< ?2)/.test(q)) next.duration = 'Under 2h'
  if (/(2-5|2 to 5|few hours)/.test(q)) next.duration = '2-5h'
  if (/(5\+|deep|long)/.test(q)) next.duration = '5h+'
  for (const p of STUDY_PATHWAYS) {
    if (q.includes(p.label.toLowerCase()) || p.id.split('-').every(part => q.includes(part) || q.includes(p.label.toLowerCase().split(' ')[0]))) {
      if (q.includes('eastern') && p.id === 'eastern-traditions') { next.pathway = p.id; break }
      if (q.includes('indigenous') || q.includes('african')) { if (p.id === 'indigenous-african') { next.pathway = p.id; break } }
      if (q.includes('ethic') || q.includes('dialogue') || q.includes('interfaith')) { if (p.id === 'interfaith-ethics') { next.pathway = p.id; break } }
      if (q.includes('foundation') || q.includes('world religion')) { if (p.id === 'world-religions') { next.pathway = p.id; break } }
    }
  }
  const traditions = ['Christianity','Islam','Judaism','Hinduism','Buddhism','Sikhism','African Traditional Religions','Indigenous Traditions','Comparative Interfaith Ethics']
  for (const t of traditions) { if (q.includes(t.toLowerCase().split(' ')[0])) { next.cat = t; break } }
  return next
}

export function rankCoursesByPrompt(courses: Course[], prompt: string): Course[] {
  const terms = prompt.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length > 2)
  if (!terms.length) return courses
  const scored = courses.map(c => {
    const hay = `${c.title} ${c.subtitle} ${c.description || ''} ${c.category} ${c.level} ${credentialTypeLabel(c.credentialType)} ${(c.tags || []).join(' ')} ${(c.outcomes || []).join(' ')}`.toLowerCase()
    let score = 0
    for (const t of terms) if (hay.includes(t)) score += 2
    const cred = normalizeCredentialType(c.credentialType)
    if (/(certificate)/.test(prompt.toLowerCase()) && cred === 'certificate') score += 2
    if (/(diploma)/.test(prompt.toLowerCase()) && cred === 'diploma') score += 2
    if (/(bachelor)/.test(prompt.toLowerCase()) && cred === 'bachelors_track') score += 2
    if (/(master)/.test(prompt.toLowerCase()) && cred === 'masters_track') score += 2
    if (/(phd|doctor)/.test(prompt.toLowerCase()) && cred === 'phd_track') score += 2
    const hours = courseMetadataDefaults(c).estimatedHours
    if (/(short|under 2)/.test(prompt.toLowerCase()) && hours < 2) score += 1
    return { c, score }
  })
  scored.sort((a, b) => b.score - a.score || (b.c.popularity || 0) - (a.c.popularity || 0))
  return scored.filter(s => s.score > 0).map(s => s.c)
}
