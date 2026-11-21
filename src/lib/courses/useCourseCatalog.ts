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

function allowStaticFallback(): boolean {
  // Static data is allowed only in dev or when explicitly enabled.
  return !!import.meta.env.DEV || import.meta.env.VITE_ALLOW_STATIC_FALLBACK === 'true'
}

export function usePublicCourseCatalog() {
  const fallbackAllowed = allowStaticFallback()
  const q = useQuery({
    queryKey: courseQueryKeys.publicCatalog,
    queryFn: fetchPublicCatalogCourses,
    staleTime: 30_000,
    initialData: fallbackAllowed ? () => publishedCourses(staticCourses) : undefined,
    retry: 1,
  })
  const courses = (q.data ?? (fallbackAllowed ? publishedCourses(staticCourses) : [])) as Course[]
  return { ...q, courses, fallbackAllowed }
}

export function useCourseCatalog() {
  const fallbackAllowed = allowStaticFallback()
  const q = useQuery({
    queryKey: courseQueryKeys.catalog,
    queryFn: fetchCatalogCoursesForReader,
    staleTime: 30_000,
    initialData: fallbackAllowed ? () => catalogCourses(staticCourses) : undefined,
    retry: 1,
  })
  const courses = (q.data ?? (fallbackAllowed ? catalogCourses(staticCourses) : [])) as Course[]
  return { ...q, courses, fallbackAllowed }
}

export function useCourseBySlug(slug: string | undefined) {
  const fallbackAllowed = allowStaticFallback()
  const q = useQuery({
    queryKey: courseQueryKeys.bySlug(slug || ''),
    queryFn: () => fetchCourseBySlug(slug || ''),
    enabled: !!slug,
    staleTime: 30_000,
    retry: 1,
  })
  const fallback = useMemo(() => {
    if (!slug || !fallbackAllowed) return null
    return catalogCourses(staticCourses).find(c => c.slug === slug) || null
  }, [slug, fallbackAllowed])
  return { ...q, course: (q.data ?? fallback) as Course | null, fallbackAllowed }
}

export function courseCatalogSync(): Course[] {
  // For rare non-hook contexts; prefers local/static view.
  return catalogCourses(staticCourses)
}

export function publishedCatalogSync(): Course[] {
  return publishedCourses(staticCourses)
}

export const coursesBackendIsServer = !!supabase
export const staticCourseFallbackAllowed = allowStaticFallback()
