import { describe, expect, it } from 'vitest'
import { defaultCatalogFilters, filterCourses } from './filters'
import type { Course } from '../../types'

const base: Course = {
  id: 'c1', slug: 'one', title: 'Interfaith Dialogue', subtitle: 'Reading-first course', description: '',
  category: 'Comparative Studies', level: 'Beginner', priceNGN: 0, instructor: 'CCTSRC Faculty', tags: [],
  outcomes: [], objectives: [], prerequisites: [], estimatedHours: 1, chapters: [], createdAt: '2026-01-01', popularity: 1,
}
const paid: Course = { ...base, id: 'c2', slug: 'two', title: 'Pastoral Care', category: 'Pastoral Studies', level: 'Advanced', priceNGN: 5000, estimatedHours: 6, popularity: 9 }

describe('catalog filters', () => {
  it('filters by keyword, category, level and price', () => {
    const courses = [base, paid]
    expect(filterCourses(courses, { ...defaultCatalogFilters, q: 'pastoral' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, cat: 'Comparative Studies' }).map(c => c.id)).toEqual(['c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, level: 'Advanced' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, price: 'Free' }).map(c => c.id)).toEqual(['c1'])
  })

  it('filters by duration buckets using estimated hours', () => {
    const courses = [base, paid]
    expect(filterCourses(courses, { ...defaultCatalogFilters, duration: 'Under 2h' }).map(c => c.id)).toEqual(['c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, duration: '5h+' }).map(c => c.id)).toEqual(['c2'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, duration: '2-5h' })).toHaveLength(0)
  })

  it('sorts by popularity and price', () => {
    const courses = [base, paid]
    expect(filterCourses(courses, defaultCatalogFilters).map(c => c.id)).toEqual(['c2', 'c1'])
    expect(filterCourses(courses, { ...defaultCatalogFilters, sort: 'Price low→high' }).map(c => c.id)).toEqual(['c1', 'c2'])
  })
})
