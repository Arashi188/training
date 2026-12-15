import { describe, expect, it } from 'vitest'
import { defaultCatalogFilters, filterCourses } from './filters'
import type { Course } from '../../types'

const base: Course = {
  id: 'c1', slug: 'one', title: 'Interfaith Dialogue', subtitle: 'Reading-first course', description: '',
  category: 'Comparative Interfaith Ethics', level: 'Beginner', priceNGN: 0, instructor: 'CCTSRC Faculty', tags: [],
  outcomes: [], objectives: [], prerequisites: [], estimatedHours: 1, chapters: [], createdAt: '2026-01-01', popularity: 1,
}
const eastern: Course = { ...base, id: 'c2', slug: 'two', title: 'Buddhist Thought', category: 'Buddhism', level: 'Advanced', estimatedHours: 6, popularity: 9 }

describe('catalog filters', () => {
  it('filters by keyword, category, level and credential', () => {
    const courses = [base, eastern]
    expect(filterCourses(courses, { ...defaultCatalogFilters, q: 'buddhist' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, cat: 'Comparative Interfaith Ethics' }).map(c => c.id)).toEqual(['c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, level: 'Advanced' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, credential: 'Certificate' }).map(c => c.id)).toEqual(['c2', 'c1'])
  })

  it('filters by duration and pathway', () => {
    const courses = [base, eastern]
    expect(filterCourses(courses, { ...defaultCatalogFilters, duration: 'Under 2h' }).map(c => c.id)).toEqual(['c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, duration: '5h+' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, pathway: 'eastern-traditions' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, pathway: 'interfaith-ethics' }).map(c => c.id)).toEqual(['c1'])
  })

  it('sorts by popularity and newest', () => {
    const courses = [base, eastern]
    expect(filterCourses(courses, defaultCatalogFilters).map(c => c.id)).toEqual(['c2', 'c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, sort: 'Newest' }).map(c => c.id)).toEqual(['c1', 'c2'])
  })

  it('filters by price (All / Free / Paid)', () => {
    const paid: Course = { ...base, id: 'c3', slug: 'three', title: 'Advanced Research', isPaid: true, priceAmount: 15000, currency: 'NGN' }
    const usdPaid: Course = { ...base, id: 'c4', slug: 'four', title: 'Ethics in Depth', isPaid: true, priceAmount: 19, currency: 'USD' }
    const courses = [base, eastern, paid, usdPaid]
    expect(filterCourses(courses, { ...defaultCatalogFilters, price: 'All' }).map(c => c.id)).toEqual(['c2', 'c1', 'c3', 'c4'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, price: 'Free' }).map(c => c.id)).toEqual(['c2', 'c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, price: 'Paid' }).map(c => c.id)).toEqual(['c3', 'c4'])
  })

  it('treats legacy priceNGN-only rows as Free under the new model', () => {
    const legacy: Course = { ...base, id: 'c5', slug: 'five', title: 'Legacy Priced', priceNGN: 12000 }
    expect(filterCourses([legacy], { ...defaultCatalogFilters, price: 'Free' }).map(c => c.id)).toEqual(['c5'])
    expect(filterCourses([legacy], { ...defaultCatalogFilters, price: 'Paid' })).toEqual([])
  })
})