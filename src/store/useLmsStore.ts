import { create } from 'zustand'
import type { CartItem, DayActivity, Order, Preferences, Progress, QuizAnswers } from '../types'
import { readJSON, writeJSON } from '../lib/storage'
import { todayKey } from '../lib/streak'
import { auth } from '../lib/auth/AuthService'
import { ensureDemoAccount } from '../lib/auth/seedDemo'
import type { AuthRole } from '../lib/auth/roles'
import { fetchMyCourseAccess } from '../lib/api/portal'
import { supabaseConfigured } from '../lib/supabase/client'

type CouponState = { code: string; label: string; kind: 'percent' | 'flat' | 'free'; value: number } | null
export type SessionUser = { id: string; name: string; email: string; avatarColor: string; createdAt: string; role?: AuthRole }
export type UserPrefs = Preferences & { interests?: string[]; dailyGoal?: number; onboardingDone?: boolean; saved?: string[] }
export type UserData = {
  cart: CartItem[]; coupon: CouponState; purchases: string[]; enrollments: string[]; orders: Order[];
  progress: Progress; quizAnswers: QuizAnswers; lastVisited: Record<string,string>; activity: DayActivity; preferences: UserPrefs;
}

// Bumped whenever an explicit auth action succeeds. A bootstrap `initSession`
// that started before that action must not overwrite the fresher session when
// it finally resolves (it used to bounce freshly signed-in users to /login).
let sessionEpoch = 0

const guestKey = 'lumen:v2:guest'
const userKey = (id: string) => `lumen:v2:user:${id}`
const defaultPrefs: UserPrefs = { textSize: 'm', focusMode: false, interests: [], dailyGoal: 10, onboardingDone: false, saved: [] }
const emptyData = (): UserData => ({ cart: [], coupon: null, purchases: [], enrollments: [], orders: [], progress: {}, quizAnswers: {}, lastVisited: {}, activity: {}, preferences: { ...defaultPrefs } })

function loadData(user: SessionUser | null): UserData {
  if (!user) return readJSON<UserData>(guestKey, emptyData())
  return readJSON<UserData>(userKey(user.id), emptyData())
}
function saveData(user: SessionUser | null, data: UserData) {
  writeJSON(user ? userKey(user.id) : guestKey, data)
}

interface State {
  session: { loading: boolean; user: SessionUser | null; role?: AuthRole }
  data: UserData
  toasts: { id: string; message: string; type?: 'success' | 'error' | 'info' }[]
  // derived helpers in components: cart etc from data
  cart: CartItem[]
  coupon: CouponState
  purchases: string[]
  enrollments: string[]
  orders: Order[]
  progress: Progress
  quizAnswers: QuizAnswers
  lastVisited: Record<string,string>
  activity: DayActivity
  preferences: UserPrefs
  // actions
  initSession: () => Promise<void>
  loginWithDemo: () => Promise<{ok:boolean; error?:string}>
  refreshAfterAuth: (user: SessionUser) => void
  signOut: () => Promise<void>
  addToCart: (courseId: string) => void
  removeFromCart: (courseId: string) => void
  clearCart: () => void
  setCoupon: (c: CouponState) => void
  addPurchase: (ids: string[], order: Order) => void
  enrollFree: (courseId: string, order?: Order) => void
  toggleLessonComplete: (courseId: string, lessonId: string) => void
  setLastLesson: (courseId: string, lessonId: string) => void
  setScroll: (courseId: string, lessonId: string, y: number) => void
  setQuizAnswer: (quizId: string, data: { selectedIds: string[]; checked: boolean; correct?: boolean }) => void
  addStudySeconds: (seconds: number) => void
  setTextSize: (s: Preferences['textSize']) => void
  setFocusMode: (v: boolean) => void
  setPreferences: (p: Partial<UserPrefs>) => void
  pushToast: (message: string, type?: 'success' | 'error' | 'info') => void
  dismissToast: (id: string) => void
  refreshEntitlements: () => Promise<void>
  resetDemo: () => void
}

function withData(s: State, patch: Partial<UserData>): Partial<State> {
  const data = { ...s.data, ...patch }
  saveData(s.session.user, data)
  return { data, cart: data.cart, coupon: data.coupon, purchases: data.purchases, enrollments: data.enrollments, orders: data.orders, progress: data.progress, quizAnswers: data.quizAnswers, lastVisited: data.lastVisited, activity: data.activity, preferences: data.preferences }
}

export const useLmsStore = create<State>()((set, get) => {
  const data = emptyData()
  return {
    session: { loading: true, user: null, role: undefined },
    data, cart: data.cart, coupon: data.coupon, purchases: data.purchases, enrollments: data.enrollments, orders: data.orders, progress: data.progress, quizAnswers: data.quizAnswers, lastVisited: data.lastVisited, activity: data.activity, preferences: data.preferences,
    toasts: [],
    initSession: async () => {
      const epoch = sessionEpoch
      const res = await auth.getSession()
      if (epoch !== sessionEpoch) return
      const user = res.user as SessionUser | null
      const data = loadData(user)
      set({ session: { loading: false, user, role: user?.role }, data, cart: data.cart, coupon: data.coupon, purchases: data.purchases, enrollments: data.enrollments, orders: data.orders, progress: data.progress, quizAnswers: data.quizAnswers, lastVisited: data.lastVisited, activity: data.activity, preferences: data.preferences })
      if (user) void get().refreshEntitlements()
    },
    loginWithDemo: async () => {
      await ensureDemoAccount()
      const res = await auth.signIn({ email: 'demo@cctsrc.test', password: 'Demo1234!' })
      if (!res.ok) return { ok: false, error: res.error }
      if ('needsEmailConfirmation' in res) return { ok: false, error: 'Please confirm your email before signing in.' }
      get().refreshAfterAuth(res.user as SessionUser)
      return { ok: true }
    },
    refreshAfterAuth: (user) => {
      sessionEpoch++
      // merge guest cart into user cart (local UI state); server-side merge handled separately when wired
      const guest = readJSON<UserData>(guestKey, emptyData())
      const udata = loadData(user)
      const mergedCart = [...udata.cart]
      guest.cart.forEach(it => { if (!mergedCart.some(c=>c.courseId===it.courseId) && !udata.purchases.includes(it.courseId)) mergedCart.push(it) })
      const data = { ...udata, cart: mergedCart }
      saveData(user, data)
      writeJSON(guestKey, emptyData())
      set({ session: { loading: false, user, role: user?.role }, data, cart: data.cart, coupon: data.coupon, purchases: data.purchases, enrollments: data.enrollments, orders: data.orders, progress: data.progress, quizAnswers: data.quizAnswers, lastVisited: data.lastVisited, activity: data.activity, preferences: data.preferences })
      void get().refreshEntitlements()
    },
    signOut: async () => { sessionEpoch++; await auth.signOut(); const data = loadData(null); set({ session: { loading: false, user: null, role: undefined }, data, cart: data.cart, coupon: data.coupon, purchases: data.purchases, enrollments: data.enrollments, orders: data.orders, progress: data.progress, quizAnswers: data.quizAnswers, lastVisited: data.lastVisited, activity: data.activity, preferences: data.preferences }) },
    addToCart: (courseId) => set((s) => {
      if (s.data.cart.some(c=>c.courseId===courseId) || s.data.purchases.includes(courseId)) return s
      return withData(s, { cart: [...s.data.cart, { courseId }] })
    }),
    removeFromCart: (courseId) => set((s) => withData(s, { cart: s.data.cart.filter(c=>c.courseId!==courseId) })),
    clearCart: () => set((s) => withData(s, { cart: [], coupon: null })),
    setCoupon: (c) => set((s) => withData(s, { coupon: c })),
    addPurchase: (ids, order) => set((s) => withData(s, { purchases: Array.from(new Set([...s.data.purchases, ...ids])), orders: [order, ...s.data.orders], cart: [], coupon: null })),
    enrollFree: (courseId, order) => set((s) => {
      const enrollments = s.data.enrollments.includes(courseId) ? s.data.enrollments : [...s.data.enrollments, courseId]
      const orders = order ? [order, ...s.data.orders] : s.data.orders
      return withData(s, { enrollments, orders })
    }),
    toggleLessonComplete: (courseId, lessonId) => set((s) => {
      const cur = s.data.progress[courseId] ?? { completedLessonIds: [], scroll: {} }
      const done = cur.completedLessonIds.includes(lessonId)
      const completedLessonIds = done ? cur.completedLessonIds.filter(id=>id!==lessonId) : [...cur.completedLessonIds, lessonId]
      const activity = { ...s.data.activity }
      if (!done) { const k = todayKey(); activity[k] = { lessonsCompleted: (activity[k]?.lessonsCompleted ?? 0) + 1, studySeconds: activity[k]?.studySeconds ?? 0 } }
      return withData(s, { progress: { ...s.data.progress, [courseId]: { ...cur, completedLessonIds } }, activity })
    }),
    setLastLesson: (courseId, lessonId) => set((s) => {
      const cur = s.data.progress[courseId] ?? { completedLessonIds: [], scroll: {} }
      return withData(s, { lastVisited: { ...s.data.lastVisited, [courseId]: lessonId }, progress: { ...s.data.progress, [courseId]: { ...cur, lastLessonId: lessonId } } })
    }),
    setScroll: (courseId, lessonId, y) => set((s) => {
      const cur = s.data.progress[courseId] ?? { completedLessonIds: [], scroll: {} }
      return withData(s, { progress: { ...s.data.progress, [courseId]: { ...cur, scroll: { ...cur.scroll, [lessonId]: y } } } })
    }),
    setQuizAnswer: (quizId, dataAns) => set((s) => withData(s, { quizAnswers: { ...s.data.quizAnswers, [quizId]: dataAns } })),
    addStudySeconds: (seconds) => set((s) => {
      if (seconds <= 0) return s
      const k = todayKey(); const cur = s.data.activity[k] ?? { lessonsCompleted: 0, studySeconds: 0 }
      return withData(s, { activity: { ...s.data.activity, [k]: { ...cur, studySeconds: cur.studySeconds + seconds } } })
    }),
    setTextSize: (textSize) => set((s) => withData(s, { preferences: { ...s.data.preferences, textSize } })),
    setFocusMode: (focusMode) => set((s) => withData(s, { preferences: { ...s.data.preferences, focusMode } })),
    setPreferences: (p) => set((s) => withData(s, { preferences: { ...s.data.preferences, ...p } })),
    pushToast: (message, type='info') => set((s) => ({ toasts: [...s.toasts, { id: Math.random().toString(36).slice(2), message, type }] })),
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter(t=>t.id!==id) })),
    refreshEntitlements: async () => {
      const user = get().session.user
      if (!user || !supabaseConfigured) return
      try {
        const rows = await fetchMyCourseAccess(user.id)
        const purchases = Array.from(new Set(rows.filter((r: any) => r.source === 'purchase' || r.source === 'admin_grant').map((r: any) => String(r.course_id))))
        const enrollments = Array.from(new Set(rows.filter((r: any) => r.source === 'free_enroll').map((r: any) => String(r.course_id))))
        set(s => withData(s, { purchases, enrollments }))
      } catch {
        // keep local display cache; do not silently invent access
      }
    },
    resetDemo: () => { try { localStorage.clear() } catch {}; location.reload() },
  }
})

export function computeDiscount(subtotal: number, coupon: CouponState): { discount: number } {
  if (!coupon) return { discount: 0 }
  if (coupon.kind === 'percent') return { discount: Math.round(subtotal * coupon.value) }
  if (coupon.kind === 'flat') return { discount: Math.min(subtotal, coupon.value) }
  if (coupon.kind === 'free') return { discount: subtotal }
  return { discount: 0 }
}
