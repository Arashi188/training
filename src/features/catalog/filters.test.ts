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
})