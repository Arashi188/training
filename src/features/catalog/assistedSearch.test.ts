import { describe, expect, it } from 'vitest'
import { rankCoursesByPrompt, suggestCatalogFilters } from './assistedSearch'
import type { Course } from '../../types'

const base: Course = {
  id: 'c1', slug: 'one', title: 'Introduction to Buddhism', subtitle: '', description: 'Foundations',
  category: 'Buddhism', level: 'Beginner', priceNGN: 0, instructor: 'Faculty', tags: ['meditation'], outcomes: [],
  chapters: [], createdAt: '2026-01-01', popularity: 1, estimatedHours: 1, credentialType: 'certificate'
}
const c2: Course = { ...base, id: 'c2', slug: 'two', title: 'Interfaith Ethics Diploma', category: 'Comparative Interfaith Ethics', level: 'Advanced', estimatedHours: 8, credentialType: 'diploma', popularity: 5, tags: ['ethics'] }

describe('assistedSearch', () => {
  it('suggests filters from natural language', () => {
    expect(suggestCatalogFilters('short beginner certificate in buddhism').credential).toBe('Certificate')
    expect(suggestCatalogFilters('advanced diploma in interfaith ethics').pathway).toBe('interfaith-ethics')
  })
  it('ranks matching courses without provider calls', () => {
    expect(rankCoursesByPrompt([base, c2], 'buddhist meditation beginner')[0]?.id).toBe('c1')
  })
})