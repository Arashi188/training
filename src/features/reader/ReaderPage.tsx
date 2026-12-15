import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bot, Menu, ChevronLeft, ChevronRight, ChevronDown, CheckCircle2, Circle, Lock, Eye, X, Maximize2, Minimize2, HelpCircle, Flag } from 'lucide-react'
import { courseLessonCount, lessonMinutes } from '../../lib/readingTime'
import { BlockView, slugify } from './blocks'
import { useLmsStore } from '../../store/useLmsStore'
import { useAuth } from '../../lib/auth/useAuth'
import { isStaff } from '../../lib/auth/roles'
import { supabase, supabaseConfigured } from '../../lib/supabase/client'
import { fetchPronunciationOverrides } from '../../lib/api/admin'
import { buildLessonSpeech } from '../../lib/speech/lessonSpeech'
import { ReadAloudPlayer, useReadAloudController } from './ReadAloudPlayer'
import type { VoicePrefs } from '../../lib/speech/voicePrefs'
import { writeLocalVoicePrefs } from '../../lib/speech/voicePrefs'
import { useCourseBySlug } from '../../lib/courses/useCourseCatalog'
import { TutorDrawer } from './TutorDrawer'
import { SyncQueueIndicator } from '../../components/SyncQueueIndicator'
import { upsertLessonProgress, upsertQuizAttempt, upsertStudyDay, enrollFreeCourse } from '../../lib/api/portal'
import { coursePricing, formatCoursePrice } from '../../lib/pricing'
import { reportContent } from '../../lib/api/feedback'
import { replayQueuedNote } from '../../lib/api/notes'
import { ReflectionNotes } from './ReflectionNotes'

export function ReaderPage() {
  const params = useParams()
  const slug = params.courseSlug || (params as any).slug
  const lessonId = params.lessonId
  const { user } = useAuth()
  const nav = useNavigate()
  const { course, isLoading, isError, error, refetch, fallbackAllowed } = useCourseBySlug(slug)
  const purchases = useLmsStore(s => s.purchases)
  const enrollments = useLmsStore(s => s.enrollments)
  const progress = useLmsStore(s => s.progress)
  const toggleComplete = useLmsStore(s => s.toggleLessonComplete)
  const setLast = useLmsStore(s => s.setLastLesson)
  const setScrollStore = useLmsStore(s => s.setScroll)
  const addStudy = useLmsStore(s => s.addStudySeconds)
  const prefs = useLmsStore(s => s.preferences)
  const setTextSize = useLmsStore(s => s.setTextSize)
  const setFocusMode = useLmsStore(s => s.setFocusMode)
  const quizAnswers = useLmsStore(s => s.quizAnswers)
  const refreshEntitlements = useLmsStore(s => s.refreshEntitlements)
  const pushToast = useLmsStore(s => s.pushToast)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [scrollPct, setScrollPct] = useState(0)
  const [nudge, setNudge] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('factual_error')
  const [reportDetails, setReportDetails] = useState('')
  const [pronunciations, setPronunciations] = useState<Record<string, string>>({})
  const [profilePrefs, setProfilePrefs] = useState<any>(null)
  const [currentSentId, setCurrentSentId] = useState<string | null>(null)
  const lastActive = useRef(Date.now())
  const lastUserScroll = useRef(Date.now())
  const visible = useRef(true)
  const speechPlayingRef = useRef(false)

  const flat = useMemo(() => course ? course.chapters.flatMap(ch => ch.lessons.map(l => ({ ...l, chapterId: ch.id, chapterTitle: ch.title }))) : [], [course])
  const idx = flat.findIndex(l => l.id === lessonId)
  const lesson = flat[idx]
  const staffPreview = isStaff(user?.role)
  const entitled = !!course && (purchases.includes(course.id) || enrollments.includes(course.id))
  const canRead = !!lesson && (lesson.isPreview || staffPreview || (user ? entitled : false))
  const showSignupBanner = !!lesson && lesson.isPreview && !user
  const needsLoginForNonPreview = !!lesson && !lesson.isPreview && !user
  const completed = course ? (progress[course.id]?.completedLessonIds ?? []) : []
  const isComplete = lesson ? completed.includes(lesson.id) : false
  const totalL = course ? courseLessonCount(course) : 0
  const pct = totalL ? Math.round((completed.length / totalL) * 100) : 0
  const lessonQuizIds = (lesson?.blocks || []).filter((b: any) => b.type === 'quiz').map((b: any) => b.quiz.id as string)
  const quizCorrect = lessonQuizIds.filter(id => quizAnswers[id]?.checked && quizAnswers[id]?.correct).length
  const [openCh, setOpenCh] = useState<string | null>(lesson?.chapterId ?? null)

  /** Free-course inline enrollment from the paywall (paid courses go to checkout). */
  const enrollInline = async () => {
    if (!course || !user) return
    try {
      if (supabaseConfigured) { await enrollFreeCourse(course.id); await refreshEntitlements() }
      else { useLmsStore.getState().enrollFree(course.id, { id: `FREE-${Date.now().toString(36).toUpperCase()}`, date: new Date().toISOString(), items: [{ courseId: course.id, title: course.title, priceNGN: 0 }], subtotal: 0, discount: 0, total: 0, customer: { name: user.name, email: user.email }, method: 'Card' }) }
      pushToast('Enrolled — you can start learning', 'success')
    } catch (e: any) {
      pushToast(e?.message || 'Could not enroll. Please try again.', 'error')
    }
  }

  useEffect(() => { if (lesson?.chapterId) setOpenCh(lesson.chapterId) }, [lesson?.chapterId])
  useEffect(() => { if (course && lesson) setLast(course.id, lesson.id) }, [course?.id, lesson?.id])
  useEffect(() => {
    if (!course || !lesson) return
    const y = progress[course.id]?.scroll?.[lesson.id] ?? 0
    const t = setTimeout(() => window.scrollTo({ top: y, behavior: 'auto' }), 0)
    return () => clearTimeout(t)
  }, [course?.id, lesson?.id])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const map = await fetchPronunciationOverrides()
        if (!cancelled) setPronunciations(map)
      } catch { if (!cancelled) setPronunciations({}) }
    })()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!supabase || !user?.id) { setProfilePrefs(null); return }
      try {
        const { data } = await supabase.from('profiles').select('preferences').eq('id', user.id).maybeSingle()
        if (!cancelled) setProfilePrefs((data as any)?.preferences ?? null)
      } catch { if (!cancelled) setProfilePrefs(null) }
    })()
    return () => { cancelled = true }
  }, [user?.id])

  const persistVoicePrefs = useCallback(async (vp: VoicePrefs) => {
    writeLocalVoicePrefs(vp)
    if (!supabase || !user?.id) return
    try {
      const { data } = await supabase.from('profiles').select('preferences').eq('id', user.id).maybeSingle()
      const cur = ((data as any)?.preferences && typeof (data as any).preferences === 'object') ? (data as any).preferences : {}
      const next = { ...cur, voice: vp.voiceURI, rate: vp.rate, persona: vp.persona, sttLang: vp.sttLang, autoSendOnSilence: vp.autoSendOnSilence, captions: vp.captions, voiceMode: vp.voiceMode }
      await supabase.from('profiles').update({ preferences: next }).eq('id', user.id)
      setProfilePrefs(next)
    } catch { /* ignore - local prefs already saved */ }
  }, [user?.id])

  const handleSyncQueueItem = useCallback(async (item: { kind: string; payload: any }) => {
    if (!user?.id) throw new Error('Not signed in')
    if (item.kind === 'lesson_progress') await upsertLessonProgress({ user_id: user.id, ...item.payload })
    else if (item.kind === 'quiz_attempt') await upsertQuizAttempt({ user_id: user.id, ...item.payload })
    else if (item.kind === 'study_day') await upsertStudyDay({ user_id: user.id, ...item.payload })
    else if (item.kind === 'reflection_note') await replayQueuedNote(item.payload)
    else throw new Error('Unknown queue item')
  }, [user?.id])

  useEffect(() => {
    if (!course || !lesson) return
    const onScroll = () => {
      lastUserScroll.current = Date.now()
      lastActive.current = Date.now()
      const h = document.documentElement
      const max = h.scrollHeight - h.clientHeight
      setScrollPct(max > 0 ? (h.scrollTop / max) * 100 : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll()
    const save = setInterval(() => { if (!visible.current) return; setScrollStore(course.id, lesson.id, window.scrollY) }, 800)
    return () => { window.removeEventListener('scroll', onScroll); clearInterval(save); setScrollStore(course.id, lesson.id, window.scrollY) }
  }, [course?.id, lesson?.id, setScrollStore])

  // study time tracking (counts reading activity and read-aloud playback)
  useEffect(() => {
    if (!course || !lesson || !canRead) return
    const mark = () => { lastActive.current = Date.now() }
    const vis = () => { visible.current = !document.hidden }
    window.addEventListener('scroll', mark, { passive: true }); window.addEventListener('click', mark); window.addEventListener('keydown', mark); document.addEventListener('visibilitychange', vis)
    const tick = setInterval(() => {
      if (!visible.current) return
      const active = Date.now() - lastActive.current <= 60000 || speechPlayingRef.current
      if (active) addStudy(5)
    }, 5000)
    return () => { clearInterval(tick); window.removeEventListener('scroll', mark); window.removeEventListener('click', mark); window.removeEventListener('keydown', mark); document.removeEventListener('visibilitychange', vis) }
  }, [course?.id, lesson?.id, canRead, addStudy])

  const speechPlan = useMemo(() => lesson ? buildLessonSpeech(lesson, pronunciations) : { items: [], byBlock: [] }, [lesson, pronunciations])
  const courseVoiceEnabled = course ? course.voice_enabled !== false : true
  const lessonKey = course && lesson ? `${course.slug}:${lesson.id}` : 'none'
  const controller = useReadAloudController({
    items: speechPlan.items,
    enabled: !!(canRead && courseVoiceEnabled),
    lessonKey,
    profilePrefs,
    onPersistPrefs: persistVoicePrefs,
    onCurrentChange: (item) => setCurrentSentId(item?.id ?? null),
  })
  useEffect(() => { speechPlayingRef.current = controller.playing }, [controller.playing])

  // Auto-scroll to current sentence unless user scrolled manually recently
  useEffect(() => {
    if (!currentSentId) return
    if (Date.now() - lastUserScroll.current < 4000) return
    const el = document.querySelector(`[data-sent-id="${CSS.escape(currentSentId)}"]`) as HTMLElement | null
    if (!el) return
    const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    try { el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }) } catch {}
  }, [currentSentId])

  // cancel speech on route/lesson change
  useEffect(() => { return () => { try { controller.stop() } catch {} } }, [lessonKey]) // eslint-disable-line

  const go = useCallback((d: -1 | 1) => { const n = flat[idx + d]; if (n && course) { controller.stop(); nav(`/learn/${course.slug}/${n.id}`) } }, [flat, idx, course, nav, controller])

  if (isError && !fallbackAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-semibold mb-2">Could not load course</h1>
          <p className="text-[var(--muted)] mb-4">{(error as any)?.message || 'We could not load this course from the server. Please try again.'}</p>
          <div className="flex items-center justify-center gap-3">
            <button onClick={() => refetch?.()} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Retry</button>
            <Link to="/courses" className="text-[var(--accent-text)] underline">Back to courses</Link>
          </div>
        </div>
      </div>
    )
  }
  if (!course || !lesson) {
    if (isLoading) return <div className="min-h-screen flex items-center justify-center"><p className="text-[var(--muted)]">Loading lesson…</p></div>
    return <div className="min-h-screen flex items-center justify-center"><div className="text-center"><h1 className="text-2xl font-semibold mb-2">Lesson not found</h1><Link to="/courses" className="text-[var(--accent-text)] underline">Back to courses</Link></div></div>
  }

  const unanswered = lesson.blocks.filter(b => b.type === 'quiz').map(b => (b as any).quiz.id).filter(id => !quizAnswers[id]?.checked)
  const toggle = () => {
    if (!isComplete && unanswered.length > 0) setNudge(true)
    toggleComplete(course.id, lesson.id)
    pushToast(isComplete ? 'Marked as incomplete' : 'Lesson marked complete', 'success')
  }
  const headings = lesson.blocks.filter(b => b.type === 'heading' && (b as any).level === 2).map(b => (b as any).text as string)
  const textClass = prefs.textSize === 's' ? 'text-[16px]' : prefs.textSize === 'l' ? 'text-[20px]' : 'text-[18px]'

  const onListenFrom = (blockIndex: number, sentenceId?: string) => {
    const itemIdx = sentenceId
      ? speechPlan.items.findIndex(it => it.id === sentenceId)
      : speechPlan.items.findIndex(it => it.blockIndex === blockIndex)
    if (itemIdx >= 0) controller.playFrom(itemIdx)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    if (e.key.toLowerCase() === 'm') { e.preventDefault(); toggle() }
    if (e.key.toLowerCase() === 'f') { e.preventDefault(); setFocusMode(!prefs.focusMode) }
    if (e.key.toLowerCase() === 'p') { e.preventDefault(); if (controller.playing) controller.pause(); else controller.play() }
    if (e.key.toLowerCase() === 't') { e.preventDefault(); setTutorOpen(v => !v) }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-2)] text-[var(--ink)]" onKeyDownCapture={(e) => onKeyDown(e.nativeEvent)}>
      <div className="fixed top-0 left-0 right-0 h-1 bg-slate-200 z-40"><div className="h-full bg-[var(--accent)] transition-[width] duration-150" style={{ width: `${scrollPct}%` }} /></div>
      <header className="sticky top-1 z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur">
        <div className="px-3 sm:px-4 h-14 flex items-center gap-2">
          <button className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" onClick={() => setSidebarOpen(true)} aria-label="Open lessons"><Menu size={20} /></button>
          <Link to="/courses" className="hidden sm:inline-flex h-9 px-3 items-center rounded-lg border border-[var(--border)] text-xs text-[var(--muted)] hover:bg-[var(--surface-2)]" data-testid="reader-back-catalog">← Catalog</Link>
          <div className="flex-1 min-w-0 text-sm text-[var(--muted)] truncate">
            <Link to={`/courses/${course.slug}`} className="hover:text-[var(--ink)]">{course.title}</Link>
            <span className="mx-1">›</span><span className="text-[var(--muted)]">{lesson.chapterTitle}</span>
            <span className="mx-1">›</span><span className="text-[var(--ink)] font-medium truncate">{lesson.title}</span>
            <div className="mt-1 flex items-center gap-2" aria-label={`Course completion ${pct}%`} data-testid="reader-completion">
              <div className="h-1.5 w-24 rounded-full bg-[var(--surface-2)] overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} /></div>
              <span className="text-[11px] text-[var(--muted)]">{pct}% complete</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {course.certificateEnabled !== false && (
              <Link to={`/courses/${course.slug}/certificate`}
                className="hidden md:inline-flex h-9 px-3 items-center rounded-lg border border-[var(--border)] text-xs text-[var(--muted)] hover:bg-[var(--surface-2)]" data-testid="reader-certificate-link">
                Certificate
              </Link>
            )}
            <button onClick={() => setTutorOpen(true)} className="h-10 px-3 inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-[var(--surface-2)] text-[var(--accent-text)] hover:bg-indigo-100 text-sm" aria-label="Ask tutor"><Bot size={16} /><span className="hidden sm:inline">Ask tutor</span></button>
            <div className="hidden sm:flex items-center border border-[var(--border)] rounded-lg overflow-hidden text-xs" role="group" aria-label="Font size">
              {(['s', 'm', 'l'] as const).map(s => <button key={s} onClick={() => setTextSize(s)} aria-label={`Font size ${s === 's' ? 'Small' : s === 'm' ? 'Medium' : 'Large'}`} className={`px-2 h-8 ${prefs.textSize === s ? 'bg-[var(--ink)] text-white' : 'hover:bg-[var(--surface-2)]'}`}>{s.toUpperCase()}</button>)}
            </div>
            <button onClick={() => setHelpOpen(v => !v)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Shortcuts"><HelpCircle size={18} /></button>
            <button onClick={() => setFocusMode(!prefs.focusMode)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Toggle focus mode">{prefs.focusMode ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          </div>
        </div>
        {helpOpen && <div className="absolute right-3 top-14 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-sm p-3 text-sm w-64 z-40"><p className="font-medium mb-1">Keyboard shortcuts</p><ul className="text-[var(--muted)] space-y-1"><li><kbd className="px-1 border rounded">←</kbd>/<kbd className="px-1 border rounded">→</kbd> Previous/Next</li><li><kbd className="px-1 border rounded">M</kbd> Mark complete</li><li><kbd className="px-1 border rounded">F</kbd> Focus mode</li><li><kbd className="px-1 border rounded">P</kbd> Play/pause read-aloud</li><li><kbd className="px-1 border rounded">T</kbd> Open tutor</li></ul></div>}
      </header>

      <div className="flex">
        {!prefs.focusMode && <aside className="hidden lg:block w-80 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] sticky top-[calc(3.5rem+4px)] h-[calc(100vh-3.5rem-4px)] overflow-auto">
          <Sidebar course={course} currentId={lesson.id} progress={progress} purchases={purchases} enrollments={enrollments} openCh={openCh} setOpenCh={setOpenCh} pct={pct} />
        </aside>}
        <main className="flex-1 min-w-0">
          <div className="mx-auto max-w-[68ch] px-4 sm:px-6 py-8 pb-28">
            <div className="mb-6">
              <p className="text-sm text-[var(--accent-text)] font-medium mb-1">{lesson.chapterTitle}</p>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--ink)] leading-tight mb-2">{lesson.title}</h1>
              <p className="text-sm text-[var(--muted)]">{lessonMinutes(lesson)} min read · {lesson.chapterTitle}</p>
            </div>

            {needsLoginForNonPreview ? (
              <div className="border border-[var(--border)] rounded-xl bg-[var(--surface)] p-6 text-center"><Lock className="mx-auto text-slate-500 mb-3" /><h2 className="text-xl font-semibold mb-2">Sign in to continue</h2><p className="text-[var(--muted)] mb-4">Create a free account or sign in to access this lesson and save your progress.</p><div className="flex gap-2 justify-center"><Link to={`/login?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-10 px-4 inline-flex items-center rounded-lg bg-[var(--accent)] text-white">Sign in</Link><Link to={`/signup?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)]">Sign up free</Link></div></div>
            ) : !canRead ? (
              <div className="relative border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--surface)]">
                <div className="p-5">
                  {lesson.blocks.slice(0, 2).map((b, i) => <BlockView key={i} block={b} index={i} />)}
                </div>
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-white via-white/95 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-center">
                  <div className="inline-flex flex-col items-center gap-3 bg-white/90 backdrop-blur border border-[var(--border)] rounded-xl p-5 shadow-sm">
                    <Lock className="text-slate-500" />
                    {coursePricing(course).isPaid ? (
                      <>
                        <div><p className="font-semibold">This lesson is part of a paid course</p><p className="text-sm text-[var(--muted)]">Enroll to unlock all lessons and track your progress.</p></div>
                        <div className="flex gap-2">
                          <button onClick={() => nav(`/checkout/${course.slug}`)} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]" data-testid="paywall-checkout">Enroll — {formatCoursePrice(course)}</button>
                          <Link to={`/courses/${course.slug}`} className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-2)]">View course</Link>
                        </div>
                      </>
                    ) : (
                      <>
                        <div><p className="font-semibold">Enroll to continue</p><p className="text-sm text-[var(--muted)]">This is a free course — enroll to unlock all lessons and save your progress.</p></div>
                        <div className="flex gap-2">
                          <button onClick={enrollInline} className="h-10 px-4 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700" data-testid="paywall-enroll-free">Enroll free</button>
                          <Link to={`/courses/${course.slug}`} className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-2)]">View course</Link>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {showSignupBanner && <div className="mb-4 rounded-xl border border-indigo-200 bg-[var(--surface-2)] p-3 text-sm text-indigo-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"><span>Sign up free to save your progress, track quizzes, and pick up where you left off.</span><div className="flex gap-2"><Link to={`/signup?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-9 px-3 inline-flex items-center rounded-lg bg-[var(--accent)] text-white">Sign up free</Link><Link to={`/login?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-9 px-3 inline-flex items-center rounded-lg border border-[var(--accent)]">Sign in</Link></div></div>}
                <div className="mb-6">
                  <ReadAloudPlayer controller={controller} courseVoiceEnabled={courseVoiceEnabled} lessonTitle={lesson.title} />
                </div>
                <article className={`prose-custom leading-[1.75] ${textClass}`}>
                  {lesson.blocks.map((b, i) => {
                    const bs = speechPlan.byBlock.find(x => x.blockIndex === i)
                    return <BlockView key={i} block={b} index={i} speech={bs && bs.kind !== 'skip' ? { currentSentId, onListenFrom, sentences: bs.sentences?.map(s => ({ id: s.id, display: s.display })) } : { currentSentId: null }} />
                  })}
                </article>
                {user && <ReflectionNotes courseKey={course.id} chapterId={lesson.chapterId} lessonId={lesson.id} />}
                {user && <div className="mt-4"><button type="button" onClick={() => setReportOpen(true)} className="inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--ink)]"><Flag size={14} /> Report an issue</button></div>}
              </>
            )}

            {canRead && user && <div className="mt-10 pt-6 border-t border-[var(--border)] space-y-4">
              <SyncQueueIndicator handler={handleSyncQueueItem} />
              {reportOpen && <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"><p className="font-medium text-sm">Report a factual or editorial issue</p><label className="block text-xs text-[var(--muted)]">Reason<select value={reportReason} onChange={e => setReportReason(e.target.value)} className="mt-1 h-10 w-full rounded border border-[var(--border)] px-2"><option value="factual_error">Factual error</option><option value="editorial_issue">Editorial issue</option><option value="broken_content">Broken content</option><option value="other">Other</option></select></label><label className="block text-xs text-[var(--muted)]">Details<textarea value={reportDetails} onChange={e => setReportDetails(e.target.value)} rows={3} className="mt-1 w-full rounded border border-[var(--border)] p-2" /></label><div className="flex gap-2"><button type="button" className="h-9 px-3 rounded bg-[var(--ink)] text-white text-sm" onClick={async () => { try { await reportContent({ courseId: (course as any)._server?.dbId || course.id, lessonId: lesson.id, reason: reportReason, details: reportDetails }); setReportOpen(false); setReportDetails(''); pushToast('Report submitted. Thank you for helping improve the course.', 'success') } catch (e:any) { pushToast(e?.message || 'Could not submit report.', 'error') } }}>Submit</button><button type="button" className="h-9 px-3 rounded border border-[var(--border)] text-sm" onClick={() => setReportOpen(false)}>Cancel</button></div></div>}
              {lessonQuizIds.length > 0 && <p className="text-sm text-[var(--muted)]" data-testid="reader-chapter-score">Chapter knowledge check: <strong className="text-[var(--ink)]">{quizCorrect} / {lessonQuizIds.length}</strong> correct</p>}
              {nudge && !isComplete && unanswered.length > 0 && <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">You have unanswered knowledge checks in this lesson — consider trying them before moving on. (You can still mark this lesson complete.)</div>}
              {completed.length === totalL && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"><p className="font-semibold">Course finished</p><p className="text-sm">You’ve completed every lesson in this course. Great work.</p><Link to="/dashboard" className="inline-flex mt-2 text-sm text-emerald-800 underline">Back to dashboard</Link></div>}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <button onClick={toggle} className={`h-11 px-5 rounded-lg font-medium inline-flex items-center justify-center gap-2 ${isComplete ? 'bg-[var(--surface)] border border-emerald-300 text-emerald-700 hover:bg-emerald-50' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                  <CheckCircle2 size={18} />{isComplete ? 'Completed (undo)' : 'Mark as Complete'}
                </button>
                <div className="flex gap-2">
                  <button onClick={() => go(-1)} disabled={idx === 0} className="flex-1 sm:flex-none h-11 px-4 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)] disabled:opacity-40 inline-flex items-center justify-center gap-1"><ChevronLeft size={16} /> <span className="truncate max-w-[10rem]">{idx > 0 ? flat[idx - 1].title : 'Previous'}</span></button>
                  <button onClick={() => go(1)} disabled={idx === flat.length - 1} className="flex-1 sm:flex-none h-11 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 inline-flex items-center justify-center gap-1"><span className="truncate max-w-[10rem]">{idx < flat.length - 1 ? flat[idx + 1].title : 'Next'}</span> <ChevronRight size={16} /></button>
                </div>
              </div>
            </div>}
          </div>
        </main>
        {!prefs.focusMode && headings.length > 0 && <aside className="hidden xl:block w-56 shrink-0 sticky top-[calc(3.5rem+4px)] h-[calc(100vh-3.5rem-4px)] overflow-auto p-4 border-l border-[var(--border)] bg-[var(--surface-2)]/50">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">On this page</p>
          <ul className="space-y-1 text-sm">{headings.map(h => <li key={h}><a href={`#${slugify(h)}`} className="text-[var(--muted)] hover:text-[var(--ink)]">{h}</a></li>)}</ul>
        </aside>}
      </div>

      {sidebarOpen && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} /><aside className="absolute left-0 top-0 h-full w-[min(92vw,340px)] bg-[var(--surface)] border-r border-[var(--border)] shadow-xl flex flex-col"><div className="p-3 border-b border-[var(--border)] flex items-center justify-between"><span className="font-semibold">Lessons</span><button onClick={() => setSidebarOpen(false)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]"><X size={18} /></button></div><div className="flex-1 overflow-auto"><Sidebar course={course} currentId={lesson.id} progress={progress} purchases={purchases} enrollments={enrollments} openCh={openCh} setOpenCh={setOpenCh} pct={pct} onNav={() => setSidebarOpen(false)} /></div></aside></div>}
      <TutorDrawer
        open={tutorOpen}
        onClose={() => setTutorOpen(false)}
        lessonId={lesson.id}
        lessonTitle={lesson.title}
        focus={undefined}
        canUseTutor={canRead}
        onResumeReading={() => { setTutorOpen(false); requestAnimationFrame(() => { try { window.scrollTo({ top: 0, behavior: 'smooth' }) } catch { window.scrollTo(0, 0) } }) }}
      />
    </div>
  )
}

function Sidebar({ course, currentId, progress, purchases, enrollments = [], openCh, setOpenCh, pct, onNav }: any) {
  const entitled = purchases.includes(course.id) || enrollments.includes(course.id)
  const completed: string[] = progress[course.id]?.completedLessonIds ?? []
  return (
    <div className="p-4">
      <Link to={`/courses/${course.slug}`} className="font-semibold text-[var(--ink)] hover:text-[var(--accent-text)] block mb-2">{course.title}</Link>
      <div className="mb-4">
        <div className="flex justify-between text-xs text-[var(--muted)] mb-1"><span>Overall progress</span><span>{pct}%</span></div>
        <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="space-y-2">
        {course.chapters.map((ch: any) => {
          const ids = ch.lessons.map((l: any) => l.id)
          const done = ids.filter((id: string) => completed.includes(id)).length
          const chPct = ids.length ? Math.round((done / ids.length) * 100) : 0
          const open = openCh === ch.id
          return (
            <div key={ch.id} className="border border-[var(--border)] rounded-xl overflow-hidden">
              <button onClick={() => setOpenCh(open ? null : ch.id)} className="w-full p-3 flex items-center gap-2 text-left hover:bg-[var(--surface-2)]" aria-expanded={open}>
                <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0"><circle cx="18" cy="18" r="15" fill="none" stroke="#e2e8f0" strokeWidth="4" /><circle cx="18" cy="18" r="15" fill="none" stroke="#4f46e5" strokeWidth="4" strokeDasharray={`${chPct * 0.942} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" /></svg>
                <div className="flex-1 min-w-0"><p className="text-sm font-medium text-[var(--ink)] truncate">{ch.title}</p><p className="text-xs text-[var(--muted)]">{done}/{ids.length} lessons</p></div>
                <ChevronDown size={16} className={`text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && <ul className="pb-2 px-2 space-y-0.5">
                {ch.lessons.map((l: any) => {
                  const isDone = completed.includes(l.id)
                  const isCurrent = l.id === currentId
                  const locked = !l.isPreview && !entitled
                  const Icon = isDone ? CheckCircle2 : isCurrent ? Circle : locked ? Lock : Eye
                  const color = isDone ? 'text-emerald-600' : isCurrent ? 'text-[var(--accent-text)]' : locked ? 'text-slate-400' : 'text-slate-400'
                  const row = <div className={`flex items-start gap-2 p-2 rounded-lg text-sm ${isCurrent ? 'bg-[var(--surface-2)] text-indigo-900' : 'hover:bg-[var(--surface-2)] text-[var(--muted)]'}`}>
                    <Icon size={16} className={`mt-0.5 shrink-0 ${color}`} />
                    <div className="min-w-0 flex-1"><p className="leading-snug">{l.title}</p><p className="text-xs text-slate-500">{lessonMinutes(l)} min {l.isPreview && !entitled ? '· Preview' : ''}</p></div>
                  </div>
                  return <li key={l.id}>{locked ? <div aria-disabled className="opacity-80">{row}</div> : <Link to={`/learn/${course.slug}/${l.id}`} onClick={onNav}>{row}</Link>}</li>
                })}
              </ul>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
