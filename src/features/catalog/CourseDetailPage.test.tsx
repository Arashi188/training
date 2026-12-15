// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { CourseDetailPage } from './CourseDetailPage'
import type { Course } from '../../types'

const h = vi.hoisted(() => ({
  course: null as Course | null,
  user: { id: 'u1', name: 'Ada', email: 'ada@example.com' } as any,
  enrollFreeCourse: vi.fn(async () => ({ ok: true })),
  pushToast: vi.fn(),
  refreshEntitlements: vi.fn(),
  enrollFree: vi.fn(),
}))

vi.mock('../../lib/auth/useAuth', () => ({ useAuth: () => ({ user: h.user }) }))
vi.mock('../../lib/courses/useCourseCatalog', () => ({
  useCourseBySlug: () => ({
    course: h.course,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    fallbackAllowed: false,
  }),
  useCourseCatalog: () => ({ courses: [] }),
}))
vi.mock('../../lib/api/portal', () => ({
  enrollFreeCourse: h.enrollFreeCourse,
  fetchMySavedCourses: vi.fn(async () => []),
  removeCourseBookmark: vi.fn(),
  saveCourseBookmark: vi.fn(),
}))
vi.mock('../../lib/api/feedback', () => ({
  fetchCourseReviews: vi.fn(async () => []),
  submitCourseRating: vi.fn(),
}))
vi.mock('../../lib/supabase/client', () => ({ supabaseConfigured: true }))
vi.mock('../../store/useLmsStore', () => ({
  useLmsStore: (sel: any) =>
    sel({
      purchases: [],
      enrollments: [],
      enrollFree: h.enrollFree,
      refreshEntitlements: h.refreshEntitlements,
      pushToast: h.pushToast,
      progress: {},
      lastVisited: {},
    }),
}))

const base: Course = {
  id: 'ext-1',
  slug: 'interfaith-dialogue',
  title: 'Interfaith Dialogue',
  subtitle: 'A reading-first short course',
  description: 'Learn to dialogue across traditions.',
  category: 'Comparative Studies',
  level: 'Beginner',
  priceNGN: 0,
  instructor: 'CCTSRC Faculty',
  tags: [],
  outcomes: ['Practice respectful dialogue.'],
  chapters: [
    {
      id: 'ch1',
      title: 'Foundations',
      lessons: [
        { id: 'l1', title: 'Preview lesson', isPreview: true, blocks: [{ type: 'paragraph', text: 'Hi' }] },
        { id: 'l2', title: 'Full lesson', isPreview: false, blocks: [{ type: 'paragraph', text: 'Secret' }] },
      ],
    },
  ],
  createdAt: '',
  popularity: 1,
}

function LocationProbe() {
  const loc = useLocation()
  return <div data-testid="location">{loc.pathname}</div>
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <Routes>
        <Route path="/courses/:slug" element={<CourseDetailPage />} />
        <Route path="/checkout/:slug" element={<div data-testid="checkout-page" />} />
        <Route path="/signup" element={<div data-testid="signup-page" />} />
        <Route path="/learn/:slug/:lesson" element={<div data-testid="reader-page" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('CourseDetailPage pricing CTA', () => {
  afterEach(() => {
    cleanup()
    h.course = null
    vi.clearAllMocks()
  })

  it('offers one-click free enrollment for free courses', async () => {
    h.course = { ...base }
    renderAt('/courses/interfaith-dialogue')
    expect(screen.getByTestId('detail-price').textContent).toBe('Free to learn')
    expect(screen.getByText('Enroll free')).toBeTruthy()
    fireEvent.click(screen.getByText('Enroll free'))
    await waitFor(() => expect(h.enrollFreeCourse).toHaveBeenCalledWith('ext-1'))
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/learn/interfaith-dialogue/l1'))
  })

  it('shows the formatted price and routes paid learners to checkout', () => {
    h.course = { ...base, isPaid: true, priceAmount: 15000, currency: 'NGN' }
    renderAt('/courses/interfaith-dialogue')
    expect(screen.getByTestId('detail-price').textContent).toBe('₦15,000')
    const cta = screen.getByTestId('detail-cta-checkout')
    expect(cta.textContent).toBe('Enroll — ₦15,000')
    fireEvent.click(cta)
    expect(screen.getByTestId('location').textContent).toBe('/checkout/interfaith-dialogue')
    expect(h.enrollFreeCourse).not.toHaveBeenCalled()
  })

  it('routes signed-out learners to signup for paid courses', () => {
    const savedUser = h.user
    h.user = null
    h.course = { ...base, isPaid: true, priceAmount: 19, currency: 'USD' }
    renderAt('/courses/interfaith-dialogue')
    const cta = screen.getByTestId('detail-cta-checkout')
    expect(cta.textContent).toBe('Sign up to enroll — $19.00')
    fireEvent.click(cta)
    expect(screen.getByTestId('location').textContent).toBe('/signup')
    h.user = savedUser
  })
})
