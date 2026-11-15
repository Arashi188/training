import { courses } from '../../data/courses'
import type { User } from './AuthService'
import { supabaseConfigured } from '../supabase/client'
import { localBackendEnabled } from '../env'

function b64(buf: ArrayBuffer | Uint8Array) { const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s=''; bytes.forEach(b=>s+=String.fromCharCode(b)); return btoa(s) }
async function hashPassword(password: string, saltB64?: string, iterations = 120000) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), c=>c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' }, key, 256)
  return { hash: b64(bits), salt: b64(salt), iterations }
}
function read<T>(k:string,f:T):T{ try{const r=localStorage.getItem(k); return r?JSON.parse(r):f}catch{return f} }
function write(k:string,v:any){ try{localStorage.setItem(k,JSON.stringify(v))}catch{} }

let inflight: Promise<User | null> | null = null

/**
 * Idempotent local-backend seed: creates the documented demo student and the
 * /admin account in `lumen:v2:users` (no-op when Supabase is configured).
 * Memoized while running so app-init and the sign-in form share one run.
 */
export function ensureDemoAccount(): Promise<User | null> {
  if (supabaseConfigured) return Promise.resolve(null)
  // Never seed on a public deployment: the demo admin password is documented,
  // so creating this account in production would hand out admin access.
  if (!localBackendEnabled) return Promise.resolve(null)
  if (!inflight) inflight = seedLocalAccounts().finally(() => { inflight = null })
  return inflight
}

const ADMIN_EMAIL = 'admin@cctsrc.test'
const ADMIN_PASSWORD = 'Admin1234!'
const ADMIN_CHECKED = 'lumen:v2:admin:pwcheck'

async function seedLocalAccounts(): Promise<User | null> {
  const USERS_KEY='lumen:v2:users'
  const users = read<User[]>(USERS_KEY, [])
  // Admin account for the /admin panel (local backend). Email match in
  // AuthService grants role='admin'. Created before the demo early-return so
  // it exists on first load — not only after the demo button is pressed.
  let admin = users.find(u=>u.email===ADMIN_EMAIL)
  if (!admin) {
    const a = await hashPassword(ADMIN_PASSWORD)
    admin = { id:'u_admin', name:'CCTSRC Admin', email:ADMIN_EMAIL, avatarColor:'#d4a017', createdAt:new Date().toISOString(), passwordHash:a.hash, salt:a.salt, iterations:a.iterations }
    users.push(admin)
    write(USERS_KEY, users)
  } else if (read<string>(ADMIN_CHECKED, '') !== '1') {
    // One-time guarantee that the documented local credential works, e.g. when
    // an account with this email was created earlier via sign-up. Skipped
    // afterwards so a deliberately changed password is never reset again.
    const { hash, salt, iterations } = await hashPassword(ADMIN_PASSWORD, admin.salt, admin.iterations)
    if (hash !== admin.passwordHash) { admin.passwordHash = hash; admin.salt = salt; admin.iterations = iterations; write(USERS_KEY, users) }
    write(ADMIN_CHECKED, '1')
  }
  if (users.some(u=>u.email==='demo@cctsrc.test')) return users.find(u=>u.email==='demo@cctsrc.test')!
  // migrate old demo if present
  const old = users.find(u=>u.email==='demo@lumen.app')
  if (old) { old.email='demo@cctsrc.test'; old.name='Demo Student'; write(USERS_KEY, users); return old }
  const { hash, salt, iterations } = await hashPassword('Demo1234!')
  const demo: User = { id:'u_demo', name:'Demo Student', email:'demo@cctsrc.test', avatarColor:'#0b2a4a', createdAt:'2026-04-01T09:00:00.000Z', passwordHash:hash, salt, iterations }
  users.push(demo); write(USERS_KEY, users)

  const shortCourse = courses.find(c=>c.priceNGN>0) || courses[0]
  const freeCourse = courses.find(c=>c.priceNGN===0) || courses[1] || courses[0]
  const paidLessons = shortCourse.chapters.flatMap(c=>c.lessons)
  const completed = paidLessons.slice(0,3).map(l=>l.id)
  const now = new Date()
  const dayKey = (d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  const activity:any = {}
  for(let i=0;i<4;i++){ const d=new Date(now); d.setDate(d.getDate()-i); activity[dayKey(d)]={ lessonsCompleted: 1, studySeconds: 600 + i*120 } }
  const order = { id:'CCT-DEMO-ORDER', date: new Date(now.getTime()-86400000*3).toISOString(), items:[{courseId:shortCourse.id,title:shortCourse.title,priceNGN:shortCourse.priceNGN}], subtotal:shortCourse.priceNGN, discount: 0, total: shortCourse.priceNGN, customer:{name:'Demo Student',email:'demo@cctsrc.test'}, method:'Card' as const }

  const portal = {
    sample: true,
    programme: 'Bachelor of Theology (Year 1)',
    courses: [
      // Grade letters follow the prospectus 4.0 scale (A≥80, B≥70, C≥60, D≥50)
      { code:'BTH 101', title:'Introduction to Theology', units:3, grade:'B', score:78 },
      { code:'BTH 102', title:'Old Testament Survey', units:3, grade:'C', score:66 },
      { code:'BTH 103', title:'New Testament Survey', units:3, grade:'B', score:74 },
      { code:'BTH 104', title:'Pastoral Foundations', units:2, grade:'C', score:62 },
      { code:'BTH 105', title:'Research & Writing Basics', units:2, grade:'D', score:55 },
    ],
    attendance: [
      { code:'BTH 101', percent:92 },{ code:'BTH 102', percent:88 },{ code:'BTH 103', percent:95 },{ code:'BTH 104', percent:84 },{ code:'BTH 105', percent:90 },
    ],
    announcements: [
      { id:'a1', title:'Welcome to the CCTSRC Student Portal', date: new Date(now.getTime()-86400000*6).toISOString(), body:'This is a sample announcement. Check this space for academic updates and notices.', read:false },
      { id:'a2', title:'Short courses now available', date: new Date(now.getTime()-86400000*4).toISOString(), body:'Sample: Explore new reading-first short courses in your learning area.', read:false },
      { id:'a3', title:'Timetable reminder', date: new Date(now.getTime()-86400000*2).toISOString(), body:'Sample: Class schedules for each semester are published on Eskooly and in the Academic Catalog.', read:true },
    ],
  }

  const data = {
    cart: [], coupon: null,
    purchases: [shortCourse.id],
    enrollments: [freeCourse.id],
    orders: [order],
    progress: { [shortCourse.id]: { completedLessonIds: completed, lastLessonId: paidLessons[2]?.id, scroll:{} }, [freeCourse.id]: { completedLessonIds: [freeCourse.chapters[0].lessons[0].id], lastLessonId: freeCourse.chapters[0].lessons[1]?.id || freeCourse.chapters[0].lessons[0].id, scroll:{} } },
    quizAnswers: { },
    lastVisited: { [shortCourse.id]: paidLessons[2]?.id, [freeCourse.id]: freeCourse.chapters[0].lessons[1]?.id || freeCourse.chapters[0].lessons[0].id },
    activity,
    preferences: { textSize:'m', focusMode:false, interests:['Biblical Studies','Practical Ministry'], dailyGoal:10, onboardingDone:true, saved:[], portal },
  }
  write(`lumen:v2:user:${demo.id}`, data)
  return demo
}
