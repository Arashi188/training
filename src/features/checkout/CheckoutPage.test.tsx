// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { CheckoutPage } from './CheckoutPage'
import type { Course } from '../../types'

const h = vi.hoisted(() => ({
  course: null as Course | null,
  user: { id: 'u1', name: 'Ada', email: 'ada@example.com' } as any,
  checkoutDemo: vi.fn(async () => ({ ok: true, reference: 'CCT-DEMO-TEST' })),
  pushToast: vi.fn(),
  refreshEntitlements: vi.fn(),
  addPurchase: vi.fn(),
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
}))
vi.mock('../../lib/api/portal', () => ({ checkoutDemo: h.checkoutDemo }))
vi.mock('../../lib/supabase/client', () => ({ supabaseConfigured: true }))
vi.mock('../../store/useLmsStore', () => ({
  useLmsStore: (sel: any) =>
    sel({
      purchases: [],
      enrollments: [],
      refreshEntitlements: h.refreshEntitlements,
      addPurchase: h.addPurchase,
      pushToast: h.pushToast,
    }),
}))

const base: Course = {
  id: 'ext-1',
  slug: 'interfaith-dialogue',
  title: 'Interfaith Dialogue',
  subtitle: 'A reading-first short course',
  description: '',
  category: 'Comparative Studies',
  level: 'Beginner',
  priceNGN: 0,
  instructor: 'CCTSRC Faculty',
  tags: [],
  outcomes: [],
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
        <Route path="/checkout/:slug" element={<CheckoutPage />} />
        <Route path="/courses/:slug" element={<div data-testid="detail-page" />} />
        <Route path="/learn/:slug/:lesson" element={<div data-testid="reader-page" />} />
        <Route path="/signup" element={<div data-testid="signup-page" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('CheckoutPage', () => {
  afterEach(() => {
    cleanup()
    h.course = null
    vi.clearAllMocks()
  })

  it('redirects free courses back to their detail page', () => {
    h.course = { ...base }
    renderAt('/checkout/interfaith-dialogue')
    expect(screen.getByTestId('location').textContent).toBe('/courses/interfaith-dialogue')
  })

  it('shows the formatted price and a working demo-order seam for NGN paid courses', async () => {
    h.course = { ...base, isPaid: true, priceAmount: 15000, currency: 'NGN' }
    renderAt('/checkout/interfaith-dialogue')
    expect(screen.getByTestId('location').textContent).toBe('/checkout/interfaith-dialogue')
    expect(screen.getByTestId('checkout-price').textContent).toMatch(/₦15,000/)
    expect(screen.getByTestId('checkout-total').textContent).toMatch(/₦15,000/)
    expect(screen.getByText(/Paystack card checkout/)).toBeTruthy()
    fireEvent.click(screen.getByTestId('demo-order'))
    expect(h.checkoutDemo).toHaveBeenCalledWith([{ courseId: 'ext-1' }])
    await waitFor(() => expect(h.refreshEntitlements).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/learn/interfaith-dialogue/l1'))
  })

  it('shows the USD seam without a demo order for USD paid courses', () => {
    h.course = { ...base, isPaid: true, priceAmount: 19, currency: 'USD' }
    renderAt('/checkout/interfaith-dialogue')
    expect(screen.getByTestId('checkout-price').textContent).toBe('$19.00')
    expect(screen.getByTestId('usd-note')).toBeTruthy()
    expect(screen.queryByTestId('demo-order')).toBeNull()
    expect(screen.getByText(/Stripe card checkout/)).toBeTruthy()
  })

  it('sends signed-out learners to signup with a next param', () => {
    const savedUser = h.user
    h.user = null
    h.course = { ...base, isPaid: true, priceAmount: 15000, currency: 'NGN' }
    renderAt('/checkout/interfaith-dialogue')
    fireEvent.click(screen.getByTestId('demo-order'))
    expect(screen.getByTestId('location').textContent).toBe('/signup')
    h.user = savedUser
  })
})
