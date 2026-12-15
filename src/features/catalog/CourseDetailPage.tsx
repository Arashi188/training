import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronDown, Clock, BookOpen, CheckCircle2, Lock, Play, Bookmark, Star } from 'lucide-react'
import { courseLessonCount, courseMinutes, lessonMinutes } from '../../lib/readingTime'
import { useLmsStore } from '../../store/useLmsStore'
import { CourseCover } from '../../components/ui/CourseCover'
import { useTitle } from '../../lib/titles'
import { useAuth } from '../../lib/auth/useAuth'
import { useCourseBySlug, useCourseCatalog } from '../../lib/courses/useCourseCatalog'
import { supabaseConfigured } from '../../lib/supabase/client'
import { courseMetadataDefaults } from '../../lib/courses/mapping'
import { enrollFreeCourse, fetchMySavedCourses, removeCourseBookmark, saveCourseBookmark } from '../../lib/api/portal'
import { fetchCourseReviews, submitCourseRating, type CourseReview } from '../../lib/api/feedback'
import { credentialTypeLabel } from '../../types'
import { coursePricing, formatCoursePrice } from '../../lib/pricing'

export function CourseDetailPage() {
  const { slug } = useParams()
  const { course, isLoading, isError, error, refetch, fallbackAllowed } = useCourseBySlug(slug)
  const { courses } = useCourseCatalog()
  const nav = useNavigate()
  const purchases = useLmsStore(s => s.purchases)
  const enrollments = useLmsStore(s => s.enrollments)
  const enrollFree = useLmsStore(s => s.enrollFree)
  const refreshEntitlements = useLmsStore(s => s.refreshEntitlements)
  const pushToast = useLmsStore(s => s.pushToast)
  const progress = useLmsStore(s => s.progress)
  const lastVisited = useLmsStore(s => s.lastVisited)
  const { user } = useAuth()
  const [openCh, setOpenCh] = useState<string | null>(course?.chapters[0]?.id ?? null)
  const [saved, setSaved] = useState(false)
  const [reviews, setReviews] = useState<CourseReview[]>([])
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  useTitle(course ? course.title : 'Course')

  useEffect(() => {
    if (!user?.id || !course?.id) { setSaved(false); return }
    const dbId = (course as any)._server?.dbId || course.id
    let cancelled = false
    fetchMySavedCourses(user.id).then(rows => { if (!cancelled) setSaved(rows.some(r => r.db_course_id === dbId || r.course_id === course.id)) }).catch(() => {})
    return () => { cancelled = true }
  }, [user?.id, course?.id])

  useEffect(() => {
    if (!course?.id) return
    let cancelled = false
    fetchCourseReviews((course as any)._server?.dbId || course.id).then(r => { if (!cancelled) setReviews(r) }).catch(() => { if (!cancelled) setReviews([]) })
    return () => { cancelled = true }
  }, [course?.id])

  if (isError && !fallbackAllowed) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-semibold">Could not load course</h1>
        <p className="text-[var(--muted)] mt-2">{(error as any)?.message || 'We could not load this course from the server. Please try again.'}</p>
        <div className="mt-4 flex gap-3">
          <button onClick={() => refetch?.()} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Retry</button>
          <Link to="/courses" className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)]">Back to courses</Link>
        </div>
      </div>
    )
  }
  if (!course) {
    if (isLoading) return <div className="max-w-3xl mx-auto px-4 py-16 text-[var(--muted)]">Loading course…</div>
    return <div className="max-w-3xl mx-auto px-4 py-16"><h1 className="text-2xl font-semibold">Course not found</h1><Link to="/courses" className="text-[var(--accent-text)] underline">Back to courses</Link></div>
  }

  const purchased = purchases.includes(course.id)
  const enrolled = enrollments.includes(course.id)
  const entitled = purchased || enrolled
  const courseStatus = (course as any)?._server?.dbStatus || (course.isPublished === false ? 'draft' : 'published')
  if (courseStatus !== 'published' && !entitled) return <div className="max-w-3xl mx-auto px-4 py-16"><h1 className="text-2xl font-semibold">Course unavailable</h1><p className="text-[var(--muted)] mt-2">This course is not currently open for enrolment.</p><Link to="/courses" className="text-[var(--accent-text)] underline">Back to courses</Link></div>
  const totalL = courseLessonCount(course)
  const done = (progress[course.id]?.completedLessonIds ?? []).length
  const pct = totalL ? Math.round((done / totalL) * 100) : 0
  const flat = course.chapters.flatMap(ch => ch.lessons)
  const previewLesson = flat.find(l => l.isPreview) || flat[0]
  const resumeId = lastVisited[course.id] || (progress[course.id] as any)?.lastLessonId || flat.find(l => l.isPreview || entitled)?.id || flat[0]?.id
  const start = () => nav(`/learn/${course.slug}/${resumeId}`)
  const pricing = coursePricing(course)
  /** Paid courses hand off to /checkout/:slug; signed-out learners go via signup. */
  const goCheckout = () => {
    nav(`/signup?next=${encodeURIComponent(`/checkout/${course.slug}`)}`)
  }
  const doEnroll = async () => {
    if (!user) { nav(`/signup?next=${encodeURIComponent(`/courses/${course.slug}`)}`); return }
    try {
      if (supabaseConfigured) { await enrollFreeCourse(course.id); await refreshEntitlements() }
      else { enrollFree(course.id, { id: `FREE-${Date.now().toString(36).toUpperCase()}`, date: new Date().toISOString(), items: [{ courseId: course.id, title: course.title, priceNGN: 0 }], subtotal: 0, discount: 0, total: 0, customer: { name: user.name, email: user.email }, method: 'Card' }) }
      start()
    } catch (e: any) { pushToast(e?.message || 'Could not enroll. Please try again.', 'error') }
  }
  const related = courses.filter(c => c.category === course.category && c.id !== course.id).slice(0, 3)
  const dbId = (course as any)._server?.dbId || course.id

  const onSave = async () => {
    if (!user) { nav(`/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`); return }
    try {
      if (saved) { await removeCourseBookmark(user.id, dbId); setSaved(false); pushToast('Removed from saved courses', 'success') }
      else { await saveCourseBookmark(user.id, dbId); setSaved(true); pushToast('Saved course', 'success') }
    } catch (e: any) { pushToast(e?.message || 'Could not update saved course', 'error') }
  }

  const submitReview = async () => {
    if (!user) { nav(`/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`); return }
    try {
      await submitCourseRating(dbId, rating, reviewText)
      pushToast('Review submitted', 'success')
      setReviewText('')
      setReviews(await fetchCourseReviews(dbId))
    } catch (e: any) { pushToast(e?.message || 'Could not submit review. Reviews are available after course completion.', 'error') }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div><CourseCover course={course} className="h-48 w-full mb-4" /><div className="flex flex-wrap gap-2 mb-2"><span className="text-xs px-2 py-1 rounded-full bg-[var(--surface-2)]">{course.category}</span><span className="text-xs px-2 py-1 rounded-full bg-[var(--surface-2)]">{course.level}</span><span className="text-xs px-2 py-1 rounded-full bg-indigo-50 text-indigo-700">{credentialTypeLabel(course.credentialType)}</span>{entitled && <span className="text-xs px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">{purchased ? 'Owned' : 'Enrolled'}</span>}</div>
            <h1 className="text-3xl font-semibold text-[var(--ink)] mb-2">{course.title}</h1><p className="text-[var(--muted)] mb-3">{course.description}</p>
            <p className="text-xs text-[var(--muted)] mb-3">Self-paced interfaith study credential track. Not a formal accredited university degree.</p>
            <div className="flex flex-wrap gap-4 text-sm text-[var(--muted)]"><span className="inline-flex items-center gap-1"><BookOpen size={16} />{totalL} lessons</span><span className="inline-flex items-center gap-1"><Clock size={16} />{courseMetadataDefaults(course).estimatedHours} hours · {courseMinutes(course)} min read</span><span>By {course.instructor}</span></div></div>
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="text-lg font-semibold mb-3">What you'll learn</h2><ul className="grid sm:grid-cols-2 gap-2">{course.outcomes.map(o => <li key={o} className="flex gap-2 text-[var(--muted)]"><CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" /><span>{o}</span></li>)}</ul></section>
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="text-lg font-semibold mb-3">Curriculum</h2><div className="divide-y divide-slate-200 border border-[var(--border)] rounded-xl overflow-hidden">{course.chapters.map(ch => { const open = openCh === ch.id; return <div key={ch.id}><button onClick={() => setOpenCh(open ? null : ch.id)} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-[var(--surface-2)]" aria-expanded={open}><div><p className="font-medium">{ch.title}</p><p className="text-sm text-[var(--muted)]">{ch.lessons.length} lessons · {ch.lessons.reduce((s, l) => s + lessonMinutes(l), 0)} min</p></div><ChevronDown size={18} className={`text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} /></button>{open && <ul className="px-4 pb-3 space-y-1">{ch.lessons.map(l => { const canOpen = l.isPreview || entitled; return <li key={l.id} className="flex items-center justify-between gap-3 py-2 text-sm"><div className="flex items-center gap-2">{canOpen ? <Play size={14} className="text-[var(--accent-text)]" /> : <Lock size={14} className="text-slate-400" />}{canOpen ? <Link to={`/learn/${course.slug}/${l.id}`} className="hover:text-[var(--accent-text)] hover:underline">{l.title}</Link> : <span className="text-[var(--muted)]">{l.title}</span>}{l.isPreview && <span className="text-xs px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">Preview</span>}</div><span className="text-slate-500">{lessonMinutes(l)} min</span></li> })}</ul>}</div> })}</div></section>
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="text-lg font-semibold mb-2">Instructor &amp; publisher</h2><div className="flex items-center gap-3"><div className="h-12 w-12 rounded-full bg-indigo-100 text-[var(--accent-text)] font-semibold flex items-center justify-center">{course.instructor.split(' ').map(p => p[0]).slice(0, 2).join('')}</div><div><p className="font-medium">{course.instructor}</p><p className="text-sm text-[var(--muted)]">{course.publisher || 'Course author / publisher'}</p></div></div>{course.scholarBio && <p className="mt-3 text-sm text-[var(--muted)]">{course.scholarBio}</p>}</section>
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="text-lg font-semibold mb-3">Learner reviews</h2>
            {reviews.length === 0 ? <p className="text-sm text-[var(--muted)]">No reviews yet. Completed learners can share respectful, course-focused feedback.</p> : <div className="space-y-3">{reviews.map(r => <div key={r.id} className="rounded-lg border border-[var(--border)] p-3"><div className="flex items-center gap-1 text-amber-500">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={14} className={i < r.rating ? 'fill-current' : ''} />)}</div><p className="mt-2 text-sm text-[var(--muted)]">{r.review_text || 'Rated this course.'}</p><p className="mt-1 text-xs text-[var(--muted)]">{new Date(r.created_at).toLocaleDateString()}</p></div>)}</div>}
            <div className="mt-4 border-t border-[var(--border)] pt-4">
              <p className="font-medium mb-2">Rate this course</p>
              <div className="flex gap-1 mb-3">{[1,2,3,4,5].map(n => <button key={n} type="button" onClick={() => setRating(n)} aria-label={`Rate ${n}`} className="p-1"><Star size={20} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} /></button>)}</div>
              <textarea value={reviewText} onChange={e => setReviewText(e.target.value)} rows={3} placeholder="Share respectful, course-focused feedback (optional)" className="w-full rounded-lg border border-[var(--border)] p-3 text-sm" />
              <button type="button" onClick={submitReview} className="mt-2 h-10 px-4 rounded-lg bg-[var(--ink)] text-white text-sm">Submit review</button>
            </div>
          </section>
          {related.length > 0 && <section><h2 className="text-lg font-semibold mb-3">Related courses</h2><div className="grid sm:grid-cols-3 gap-3">{related.map(r => <Link key={r.id} to={`/courses/${r.slug}`} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden"><CourseCover course={r} className="h-24 w-full rounded-none" /><div className="p-3"><p className="font-medium text-sm">{r.title}</p></div></Link>)}</div></section>}
        </div>
        <aside><div className="sticky top-24 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3"><p className="text-2xl font-semibold" data-testid="detail-price">{pricing.isPaid ? formatCoursePrice(course) : 'Free to learn'}</p>{entitled && done > 0 && <div><div className="flex justify-between text-sm text-[var(--muted)] mb-1"><span>Progress</span><span>{pct}%</span></div><div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} /></div></div>}{entitled ? <button onClick={start} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] font-medium">{done > 0 ? 'Resume course' : 'Start course now'}</button> : pricing.isPaid ? <button onClick={() => user ? nav(`/checkout/${course.slug}`) : goCheckout()} className="w-full h-11 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] font-medium" data-testid="detail-cta-checkout">{user ? 'Enroll' : 'Sign up to enroll'} — {formatCoursePrice(course)}</button> : <button onClick={doEnroll} className="w-full h-11 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-medium">{user ? 'Enroll free' : 'Sign up to start free'}</button>}{previewLesson && <button onClick={() => nav(`/learn/${course.slug}/${previewLesson.id}`)} className="w-full h-11 rounded-lg border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-2)] font-medium inline-flex items-center justify-center gap-2"><Play size={16} /> Preview a lesson</button>}<button onClick={onSave} className="w-full h-11 rounded-lg border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-2)] font-medium inline-flex items-center justify-center gap-2"><Bookmark size={16} className={saved ? 'fill-current' : ''} /> {saved ? 'Saved' : 'Save course'}</button><div className="border-t border-[var(--border)] pt-3"><p className="font-medium mb-2">What's included</p><ul className="text-sm text-[var(--muted)] space-y-1"><li>{totalL} lessons</li><li>{courseMinutes(course)} minutes of reading</li><li>Inline quizzes with explanations</li><li>Save progress in your learner hub</li><li>{credentialTypeLabel(course.credentialType)} when eligible</li></ul></div></div></aside>
      </div>
    </div>
  )
}