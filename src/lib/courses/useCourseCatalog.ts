import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { courses as staticCourses } from '../../data/courses'
import type { Course } from '../../types'
import { catalogCourses, publishedCourses } from '../admin/courseCms'
import { fetchCatalogCoursesForReader, fetchCourseBySlug, fetchPublicCatalogCourses } from '../api/courses'
import { supabase } from '../supabase/client'

export const courseQueryKeys = {
  publicCatalog: ['public-courses'] as const,
  catalog: ['courses', 'catalog'] as const,
  bySlug: (slug: string) => ['course', 'slug', slug] as const,
}

export function usePublicCourseCatalog() {
  const q = useQuery({
    queryKey: courseQueryKeys.publicCatalog,
    queryFn: fetchPublicCatalogCourses,
    staleTime: 30_000,
    initialData: () => publishedCourses(staticCourses),
  })
  const courses = (q.data && q.data.length ? q.data : publishedCourses(staticCourses)) as Course[]
  return { ...q, courses }
}

export function useCourseCatalog() {
  const q = useQuery({
    queryKey: courseQueryKeys.catalog,
    queryFn: fetchCatalogCoursesForReader,
    staleTime: 30_000,
    initialData: () => catalogCourses(staticCourses),
  })
  const courses = (q.data && q.data.length ? q.data : catalogCourses(staticCourses)) as Course[]
  return { ...q, courses }
}

export function useCourseBySlug(slug: string | undefined) {
  const q = useQuery({
    queryKey: courseQueryKeys.bySlug(slug || ''),
    queryFn: () => fetchCourseBySlug(slug || ''),
    enabled: !!slug,
    staleTime: 30_000,
  })
  const fallback = useMemo(() => {
    if (!slug) return null
    return catalogCourses(staticCourses).find(c => c.slug === slug) || null
  }, [slug])
  return { ...q, course: (q.data ?? fallback) as Course | null }
}

export function courseCatalogSync(): Course[] {
  // For rare non-hook contexts; prefers local/static view.
  return catalogCourses(staticCourses)
}

export function publishedCatalogSync(): Course[] {
  return publishedCourses(staticCourses)
}

export const coursesBackendIsServer = !!supabase
