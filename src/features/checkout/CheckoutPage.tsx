import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck } from 'lucide-react'
import { useTitle } from '../../lib/titles'
import { useAuth } from '../../lib/auth/useAuth'
import { useCourseBySlug } from '../../lib/courses/useCourseCatalog'
import { useLmsStore } from '../../store/useLmsStore'
import { supabaseConfigured } from '../../lib/supabase/client'
import { checkoutDemo } from '../../lib/api/portal'
import { formatCoursePrice, coursePricing } from '../../lib/pricing'
import { credentialTypeLabel } from '../../types'

/**
 * Single-course checkout handoff (/checkout/:slug).
 *
 * Free courses redirect to their detail page. Paid courses show the price and
 * a payment seam: the real Paystack/Stripe integration runs server-side later —
 * no provider keys ever reach this client. NGN paid courses can complete a demo
 * order through the existing checkout_demo RPC, which grants access.
 */
export function CheckoutPage() {
  const { slug } = useParams()
  const nav = useNavigate()
  const { course, isLoading, isError, error, refetch, fallbackAllowed } = useCourseBySlug(slug)
  const { user } = useAuth()
  const purchases = useLmsStore(s => s.purchases)
  const enrollments = useLmsStore(s => s.enrollments)
  const refreshEntitlements = useLmsStore(s => s.refreshEntitlements)
  const addPurchase = useLmsStore(s => s.addPurchase)
  const pushToast = useLmsStore(s => s.pushToast)
  const [submitting, setSubmitting] = useState(false)
  useTitle('Checkout')

  const pricing = course ? coursePricing(course) : null

  // Free courses never sit at checkout — send the learner back to the detail page.
  useEffect(() => {
    if (course && !coursePricing(course).isPaid) nav(`/courses/${course.slug}`, { replace: true })
  }, [course, nav])

  if (isError && !fallbackAllowed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold">Could not load course</h1>
        <p className="text-[var(--muted)] mt-2">{(error as any)?.message || 'We could not load this course. Please try again.'}</p>
        <div className="mt-4 flex gap-3">
          <button onClick={() => refetch?.()} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Retry</button>
          <Link to="/courses" className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)]">Back to courses</Link>
        </div>
      </div>
    )
  }
  if (!course || !pricing) {
    if (isLoading) return <div className="mx-auto max-w-3xl px-4 py-16 text-[var(--muted)]">Loading checkout…</div>
    return <div className="mx-auto max-w-3xl px-4 py-16"><h1 className="text-2xl font-semibold">Course not found</h1><Link to="/courses" className="text-[var(--accent-text)] underline">Back to courses</Link></div>
  }

  const entitled = purchases.includes(course.id) || enrollments.includes(course.id)
  const flat = course.chapters.flatMap(ch => ch.lessons)
  const firstLessonId = flat.find(l => l.isPreview)?.id || flat[0]?.id || ''
  const startCourse = () => nav(`/learn/${course.slug}/${firstLessonId}`)

  const completeDemoOrder = async () => {
    if (!user) { nav(`/signup?next=${encodeURIComponent(`/checkout/${course.slug}`)}`); return }
    setSubmitting(true)
    try {
      if (supabaseConfigured) {
        await checkoutDemo([{ courseId: course.id }])
        await refreshEntitlements()
      } else {
        // Dev-offline fallback mirrors the local store purchase path.
        addPurchase([course.id], {
          id: `DEMO-${Date.now().toString(36).toUpperCase()}`,
          date: new Date().toISOString(),
          items: [{ courseId: course.id, title: course.title, priceNGN: Math.round(pricing.amount) }],
          subtotal: pricing.amount, discount: 0, total: pricing.amount,
          customer: { name: user.name, email: user.email }, method: 'Card',
        } as any)
      }
      pushToast('Payment confirmed — access granted', 'success')
      startCourse()
    } catch (e: any) {
      pushToast(e?.message || 'Could not complete the order. Please try again.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
      <Link to={`/courses/${course.slug}`} className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--ink)] mb-5">
        <ArrowLeft size={16} /> Back to course
      </Link>
      <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)] mb-1">Checkout</h1>
      <p className="text-[var(--muted)] mb-6">Single-course enrollment for {course.title}.</p>

      <div className="space-y-4">
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5" aria-label="Order summary">
          <h2 className="text-lg font-semibold mb-3">Order summary</h2>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-medium text-[var(--ink)]">{course.title}</p>
              <p className="text-sm text-[var(--muted)] mt-0.5">{course.subtitle}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="text-xs px-2 py-1 rounded-full bg-[var(--surface-2)]">{course.category}</span>
                <span className="text-xs px-2 py-1 rounded-full bg-[var(--surface-2)]">{course.level}</span>
                <span className="text-xs px-2 py-1 rounded-full bg-indigo-50 text-indigo-700">{credentialTypeLabel(course.credentialType)}</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm text-[var(--muted)]">Price</p>
              <p className="text-xl font-semibold text-[var(--ink)]" data-testid="checkout-price">{formatCoursePrice(course)}</p>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border)] mt-4 pt-4">
            <span className="font-medium text-[var(--ink)]">Total</span>
            <span className="text-lg font-semibold text-[var(--ink)]" data-testid="checkout-total">{formatCoursePrice(course)}</span>
          </div>
        </section>

        {entitled ? (
          <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-5" aria-label="Access status">
            <div className="flex items-center gap-2 text-emerald-700 font-medium"><CheckCircle2 size={18} /> You already have access to this course.</div>
            <button onClick={startCourse} className="mt-3 w-full h-11 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] font-medium">Start course</button>
          </section>
        ) : (
          <>
            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3" aria-label="Payment">
              <h2 className="text-lg font-semibold">Payment</h2>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4 flex items-start gap-3">
                <Lock size={18} className="text-[var(--muted)] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {pricing.currency === 'NGN' ? 'Paystack card checkout' : 'Stripe card checkout'} — coming soon
                  </p>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Secure card payment will be processed server-side. No payment keys or card details are collected on this page.
                  </p>
                </div>
              </div>

              {pricing.currency === 'NGN' && (
                <button
                  onClick={completeDemoOrder}
                  disabled={submitting}
                  className="w-full h-11 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] font-medium disabled:opacity-60"
                  data-testid="demo-order"
                >
                  {submitting ? 'Processing…' : user ? `Complete demo order — ${formatCoursePrice(course)}` : 'Sign up to continue'}
                </button>
              )}
              {pricing.currency === 'USD' && !user && (
                <button onClick={() => nav(`/signup?next=${encodeURIComponent(`/checkout/${course.slug}`)}`)} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] font-medium">Sign up to continue</button>
              )}
              {pricing.currency === 'USD' && (
                <p className="text-xs text-[var(--muted)]" data-testid="usd-note">
                  USD card checkout activates once Stripe is connected. Demo orders are unavailable for USD courses.
                </p>
              )}
              {!user && pricing.currency === 'NGN' && (
                <p className="text-xs text-[var(--muted)]">Already learning with us? <Link to={`/login?next=${encodeURIComponent(`/checkout/${course.slug}`)}`} className="text-[var(--accent-text)] underline">Log in</Link> instead.</p>
              )}
            </section>

            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5" aria-label="Other ways to get access">
              <div className="flex items-start gap-3">
                <ShieldCheck size={18} className="text-[var(--muted)] mt-0.5 shrink-0" />
                <p className="text-sm text-[var(--muted)]">
                  Financial aid or staff access? A CCTSRC administrator can grant you free access to this course from the admin course catalog.
                </p>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
