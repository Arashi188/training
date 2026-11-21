import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bot, Menu, ChevronLeft, ChevronRight, ChevronDown, CheckCircle2, Circle, Lock, Eye, X, Maximize2, Minimize2, HelpCircle } from 'lucide-react'
import { courseLessonCount, lessonMinutes } from '../../lib/readingTime'
import { BlockView, slugify } from './blocks'
import { useLmsStore } from '../../store/useLmsStore'
import { useAuth } from '../../lib/auth/useAuth'
import { supabase } from '../../lib/supabase/client'
import { fetchPronunciationOverrides } from '../../lib/api/admin'
import { buildLessonSpeech } from '../../lib/speech/lessonSpeech'
import { ReadAloudPlayer, useReadAloudController } from './ReadAloudPlayer'
import type { VoicePrefs } from '../../lib/speech/voicePrefs'
import { writeLocalVoicePrefs } from '../../lib/speech/voicePrefs'
import { useCourseBySlug } from '../../lib/courses/useCourseCatalog'
import { TutorDrawer } from './TutorDrawer'
import { SyncQueueIndicator } from '../../components/SyncQueueIndicator'
import { upsertLessonProgress, upsertQuizAttempt, upsertStudyDay } from '../../lib/api/portal'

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
  const pushToast = useLmsStore(s => s.pushToast)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [scrollPct, setScrollPct] = useState(0)
  const [nudge, setNudge] = useState(false)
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
  const entitled = !!course && (purchases.includes(course.id) || enrollments.includes(course.id))
  const canRead = !!lesson && (lesson.isPreview || (user ? entitled : false))
  const showSignupBanner = !!lesson && lesson.isPreview && !user
  const needsLoginForNonPreview = !!lesson && !lesson.isPreview && !user
  const completed = course ? (progress[course.id]?.completedLessonIds ?? []) : []
  const isComplete = lesson ? completed.includes(lesson.id) : false
  const totalL = course ? courseLessonCount(course) : 0
  const pct = totalL ? Math.round((completed.length / totalL) * 100) : 0
  const [openCh, setOpenCh] = useState<string | null>(lesson?.chapterId ?? null)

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
          <p className="text-slate-600 mb-4">{(error as any)?.message || 'We could not load this course from the server. Please try again.'}</p>
          <div className="flex items-center justify-center gap-3">
            <button onClick={() => refetch?.()} className="h-10 px-4 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Retry</button>
            <Link to="/courses" className="text-indigo-700 underline">Back to courses</Link>
          </div>
        </div>
      </div>
    )
  }
  if (!course || !lesson) {
    if (isLoading) return <div className="min-h-screen flex items-center justify-center"><p className="text-slate-600">Loading lesson…</p></div>
    return <div className="min-h-screen flex items-center justify-center"><div className="text-center"><h1 className="text-2xl font-semibold mb-2">Lesson not found</h1><Link to="/courses" className="text-indigo-700 underline">Back to courses</Link></div></div>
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
    <div className="min-h-screen bg-slate-50 text-slate-900" onKeyDownCapture={(e) => onKeyDown(e.nativeEvent)}>
      <div className="fixed top-0 left-0 right-0 h-1 bg-slate-200 z-40"><div className="h-full bg-indigo-600 transition-[width] duration-150" style={{ width: `${scrollPct}%` }} /></div>
      <header className="sticky top-1 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="px-3 sm:px-4 h-14 flex items-center gap-2">
          <button className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-slate-100" onClick={() => setSidebarOpen(true)} aria-label="Open lessons"><Menu size={20} /></button>
          <div className="flex-1 min-w-0 text-sm text-slate-600 truncate">
            <Link to={`/courses/${course.slug}`} className="hover:text-slate-900">{course.title}</Link>
            <span className="mx-1">›</span><span className="text-slate-700">{lesson.chapterTitle}</span>
            <span className="mx-1">›</span><span className="text-slate-900 font-medium truncate">{lesson.title}</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setTutorOpen(true)} className="h-10 px-3 inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-sm" aria-label="Ask tutor"><Bot size={16} /><span className="hidden sm:inline">Ask tutor</span></button>
            <div className="hidden sm:flex items-center border border-slate-300 rounded-lg overflow-hidden text-xs">
              {(['s', 'm', 'l'] as const).map(s => <button key={s} onClick={() => setTextSize(s)} className={`px-2 h-8 ${prefs.textSize === s ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'}`}>{s.toUpperCase()}</button>)}
            </div>
            <button onClick={() => setHelpOpen(v => !v)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-slate-100" aria-label="Shortcuts"><HelpCircle size={18} /></button>
            <button onClick={() => setFocusMode(!prefs.focusMode)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-slate-100" aria-label="Toggle focus mode">{prefs.focusMode ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          </div>
        </div>
        {helpOpen && <div className="absolute right-3 top-14 bg-white border border-slate-200 rounded-xl shadow-sm p-3 text-sm w-64 z-40"><p className="font-medium mb-1">Keyboard shortcuts</p><ul className="text-slate-700 space-y-1"><li><kbd className="px-1 border rounded">←</kbd>/<kbd className="px-1 border rounded">→</kbd> Previous/Next</li><li><kbd className="px-1 border rounded">M</kbd> Mark complete</li><li><kbd className="px-1 border rounded">F</kbd> Focus mode</li><li><kbd className="px-1 border rounded">P</kbd> Play/pause read-aloud</li><li><kbd className="px-1 border rounded">T</kbd> Open tutor</li></ul></div>}
      </header>

      <div className="flex">
        {!prefs.focusMode && <aside className="hidden lg:block w-80 shrink-0 border-r border-slate-200 bg-white sticky top-[calc(3.5rem+4px)] h-[calc(100vh-3.5rem-4px)] overflow-auto">
          <Sidebar course={course} currentId={lesson.id} progress={progress} purchases={purchases} enrollments={enrollments} openCh={openCh} setOpenCh={setOpenCh} pct={pct} />
        </aside>}
        <main className="flex-1 min-w-0">
          <div className="mx-auto max-w-[68ch] px-4 sm:px-6 py-8 pb-28">
            <div className="mb-6">
              <p className="text-sm text-indigo-700 font-medium mb-1">{lesson.chapterTitle}</p>
              <h1 className="text-3xl sm:text-4xl font-semibold text-slate-900 leading-tight mb-2">{lesson.title}</h1>
              <p className="text-sm text-slate-600">{lessonMinutes(lesson)} min read · {lesson.chapterTitle}</p>
            </div>

            {needsLoginForNonPreview ? (
              <div className="border border-slate-200 rounded-xl bg-white p-6 text-center"><Lock className="mx-auto text-slate-500 mb-3" /><h2 className="text-xl font-semibold mb-2">Sign in to continue</h2><p className="text-slate-600 mb-4">Create a free account or sign in to access this lesson and save your progress.</p><div className="flex gap-2 justify-center"><Link to={`/login?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-10 px-4 inline-flex items-center rounded-lg bg-indigo-600 text-white">Sign in</Link><Link to={`/signup?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-10 px-4 inline-flex items-center rounded-lg border border-slate-300">Sign up free</Link></div></div>
            ) : !canRead ? (
              <div className="relative border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="p-5">
                  {lesson.blocks.slice(0, 2).map((b, i) => <BlockView key={i} block={b} index={i} />)}
                </div>
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-white via-white/95 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-center">
                  <div className="inline-flex flex-col items-center gap-3 bg-white/90 backdrop-blur border border-slate-200 rounded-xl p-5 shadow-sm">
                    <Lock className="text-slate-500" />
                    <div><p className="font-semibold">This lesson is part of a paid course</p><p className="text-sm text-slate-600">Purchase the course to unlock all lessons and track your progress.</p></div>
                    <div className="flex gap-2"><button onClick={() => { useLmsStore.getState().addToCart(course.id); nav(`/courses/${course.slug}`) }} className="h-10 px-4 rounded-lg bg-slate-900 text-white hover:bg-slate-800">Add to cart</button><button onClick={() => { useLmsStore.getState().addToCart(course.id); nav(`/courses/${course.slug}`) }} className="h-10 px-4 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Buy now</button></div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {showSignupBanner && <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"><span>Sign up free to save your progress, track quizzes, and pick up where you left off.</span><div className="flex gap-2"><Link to={`/signup?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-9 px-3 inline-flex items-center rounded-lg bg-indigo-600 text-white">Sign up free</Link><Link to={`/login?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.id}`)}`} className="h-9 px-3 inline-flex items-center rounded-lg border border-indigo-300">Sign in</Link></div></div>}
                <div className="mb-6">
                  <ReadAloudPlayer controller={controller} courseVoiceEnabled={courseVoiceEnabled} lessonTitle={lesson.title} />
                </div>
                <article className={`prose-custom leading-[1.75] ${textClass}`}>
                  {lesson.blocks.map((b, i) => {
                    const bs = speechPlan.byBlock.find(x => x.blockIndex === i)
                    return <BlockView key={i} block={b} index={i} speech={bs && bs.kind !== 'skip' ? { currentSentId, onListenFrom, sentences: bs.sentences?.map(s => ({ id: s.id, display: s.display })) } : { currentSentId: null }} />
                  })}
                </article>
              </>
            )}

            {canRead && user && <div className="mt-10 pt-6 border-t border-slate-200 space-y-4">
              <SyncQueueIndicator handler={handleSyncQueueItem} />
              {nudge && !isComplete && unanswered.length > 0 && <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">You have unanswered knowledge checks in this lesson — consider trying them before moving on. (You can still mark this lesson complete.)</div>}
              {completed.length === totalL && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"><p className="font-semibold">Course finished</p><p className="text-sm">You’ve completed every lesson in this course. Great work.</p><Link to="/dashboard" className="inline-flex mt-2 text-sm text-emerald-800 underline">Back to dashboard</Link></div>}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <button onClick={toggle} className={`h-11 px-5 rounded-lg font-medium inline-flex items-center justify-center gap-2 ${isComplete ? 'bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                  <CheckCircle2 size={18} />{isComplete ? 'Completed (undo)' : 'Mark as Complete'}
                </button>
                <div className="flex gap-2">
                  <button onClick={() => go(-1)} disabled={idx === 0} className="flex-1 sm:flex-none h-11 px-4 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center justify-center gap-1"><ChevronLeft size={16} /> <span className="truncate max-w-[10rem]">{idx > 0 ? flat[idx - 1].title : 'Previous'}</span></button>
                  <button onClick={() => go(1)} disabled={idx === flat.length - 1} className="flex-1 sm:flex-none h-11 px-4 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 inline-flex items-center justify-center gap-1"><span className="truncate max-w-[10rem]">{idx < flat.length - 1 ? flat[idx + 1].title : 'Next'}</span> <ChevronRight size={16} /></button>
                </div>
              </div>
            </div>}
          </div>
        </main>
        {!prefs.focusMode && headings.length > 0 && <aside className="hidden xl:block w-56 shrink-0 sticky top-[calc(3.5rem+4px)] h-[calc(100vh-3.5rem-4px)] overflow-auto p-4 border-l border-slate-200 bg-slate-50/50">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">On this page</p>
          <ul className="space-y-1 text-sm">{headings.map(h => <li key={h}><a href={`#${slugify(h)}`} className="text-slate-600 hover:text-slate-900">{h}</a></li>)}</ul>
        </aside>}
      </div>

      {sidebarOpen && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} /><aside className="absolute left-0 top-0 h-full w-[min(92vw,340px)] bg-white border-r border-slate-200 shadow-xl flex flex-col"><div className="p-3 border-b border-slate-200 flex items-center justify-between"><span className="font-semibold">Lessons</span><button onClick={() => setSidebarOpen(false)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-slate-100"><X size={18} /></button></div><div className="flex-1 overflow-auto"><Sidebar course={course} currentId={lesson.id} progress={progress} purchases={purchases} enrollments={enrollments} openCh={openCh} setOpenCh={setOpenCh} pct={pct} onNav={() => setSidebarOpen(false)} /></div></aside></div>}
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
      <Link to={`/courses/${course.slug}`} className="font-semibold text-slate-900 hover:text-indigo-700 block mb-2">{course.title}</Link>
      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-600 mb-1"><span>Overall progress</span><span>{pct}%</span></div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-indigo-600" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="space-y-2">
        {course.chapters.map((ch: any) => {
          const ids = ch.lessons.map((l: any) => l.id)
          const done = ids.filter((id: string) => completed.includes(id)).length
          const chPct = ids.length ? Math.round((done / ids.length) * 100) : 0
          const open = openCh === ch.id
          return (
            <div key={ch.id} className="border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => setOpenCh(open ? null : ch.id)} className="w-full p-3 flex items-center gap-2 text-left hover:bg-slate-50" aria-expanded={open}>
                <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0"><circle cx="18" cy="18" r="15" fill="none" stroke="#e2e8f0" strokeWidth="4" /><circle cx="18" cy="18" r="15" fill="none" stroke="#4f46e5" strokeWidth="4" strokeDasharray={`${chPct * 0.942} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" /></svg>
                <div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-900 truncate">{ch.title}</p><p className="text-xs text-slate-600">{done}/{ids.length} lessons</p></div>
                <ChevronDown size={16} className={`text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && <ul className="pb-2 px-2 space-y-0.5">
                {ch.lessons.map((l: any) => {
                  const isDone = completed.includes(l.id)
                  const isCurrent = l.id === currentId
                  const locked = !l.isPreview && !entitled
                  const Icon = isDone ? CheckCircle2 : isCurrent ? Circle : locked ? Lock : Eye
                  const color = isDone ? 'text-emerald-600' : isCurrent ? 'text-indigo-600' : locked ? 'text-slate-400' : 'text-slate-400'
                  const row = <div className={`flex items-start gap-2 p-2 rounded-lg text-sm ${isCurrent ? 'bg-indigo-50 text-indigo-900' : 'hover:bg-slate-50 text-slate-700'}`}>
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
