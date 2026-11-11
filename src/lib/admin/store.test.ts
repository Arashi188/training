import { beforeEach, describe, expect, it } from 'vitest'
import {
  readAdmin, writeAdmin, logAudit, readApplications, writeApplications, listAllOrders,
  ADMIN_KEY, APPLICATIONS_KEY, type ApplicationRow,
} from './store'
import { storage } from '../storage'
import { applyCourseEdit, catalogCourses, publishedCourses } from './courseCms'
import { validateCoupon } from '../../data/coupons'
import {
  admitApplication, listMessages, listOrders, saveGrade, saveMessageLocal, saveSettings,
  settingsLocal, updateApplicationStatus, setCouponOverride, fetchDashboardCounts, fetchAuditLog,
} from '../api/admin'
import type { Course } from '../../types'

const sampleApp = (over: Partial<ApplicationRow> = {}): ApplicationRow => ({
  ref: 'CCT-2026-TEST1', status: 'Received', programmeLevel: 'Bachelor', specialization: '',
  mode: 'Online', name: 'Test Applicant', email: 'applicant@test', phone: '+2348000000000',
  location: 'Ekiti', education: 'WAEC', background: '', faith: '', docs: [], acknowledged: true,
  submittedAt: new Date().toISOString(), ...over,
})

beforeEach(() => {
  storage.remove(ADMIN_KEY)
  storage.remove(APPLICATIONS_KEY)
  storage.remove('lumen:v2:user:u_order')
})

describe('admin local store', () => {
  it('seeds a complete dataset on first read', () => {
    const data = readAdmin()
    expect(data.students.length).toBeGreaterThan(0)
    expect(data.grades.length).toBeGreaterThan(0)
    expect(data.announcements.length).toBeGreaterThan(0)
    expect(data.news.length).toBeGreaterThan(0)
    expect(data.messages.length).toBeGreaterThan(0)
    expect(data.settings.faq.length).toBeGreaterThan(0)
    expect(data.settings.announcementBar).toBeTruthy()
    expect(data.courseEdits).toEqual({})
    expect(data.couponOverrides).toEqual({})
    expect(data.audit.length).toBeGreaterThan(0)
  })

  it('persists patches and audit entries', () => {
    writeAdmin({ settings: { ...readAdmin().settings, announcementBar: 'Closed for the holidays' } })
    expect(readAdmin().settings.announcementBar).toBe('Closed for the holidays')
    logAudit('admin@cctsrc.test', 'test.action', 'thing', 'id-1', 'detail')
    const rows = readAdmin().audit
    expect(rows[0].action).toBe('test.action')
    expect(rows[0].actor).toBe('admin@cctsrc.test')
    expect(rows[0].detail).toBe('detail')
  })

  it('round-trips applications on the shared public key', () => {
    writeApplications([sampleApp()])
    expect(readApplications()).toHaveLength(1)
    expect(readApplications()[0].ref).toBe('CCT-2026-TEST1')
  })

  it('aggregates orders across local user keys', () => {
    storage.set('lumen:v2:user:u_order', JSON.stringify({
      orders: [{ id: 'O-1', date: '2026-01-02T00:00:00.000Z', total: 5000, userEmail: '', items: [{ courseId: 'c1', title: 'Course', priceNGN: 5000 }], payment_status: 'demo' }],
    }))
    const orders = listAllOrders()
    expect(orders).toHaveLength(1)
    expect(orders[0].userEmail).toBe('u_order')
    expect(orders[0].total).toBe(5000)
  })
})

describe('course CMS overlay', () => {
  const base: Course[] = [
    {
      id: 'c1', slug: 's1', title: 'Original', subtitle: 'Sub', description: 'Desc',
      category: 'Biblical Studies', level: 'Beginner', priceNGN: 10000, instructor: 'Lecturer',
      tags: [], outcomes: [], chapters: [], createdAt: '2026-01-01', popularity: 5,
    },
    {
      id: 'c2', slug: 's2', title: 'Second', subtitle: 'Sub2', description: 'Desc2',
      category: 'Pastoral Studies', level: 'Advanced', priceNGN: 0, instructor: 'Lecturer',
      tags: [], outcomes: [], chapters: [], createdAt: '2026-01-01', popularity: 3,
    },
  ]

  it('applies edits on top of the static catalogue', () => {
    applyCourseEdit('c1', { title: 'Renamed', priceNGN: 7500 })
    const out = catalogCourses(base)
    expect(out[0].title).toBe('Renamed')
    expect(out[0].priceNGN).toBe(7500)
    expect(out[0].subtitle).toBe('Sub') // untouched fields survive
    expect(out[1].title).toBe('Second')
  })

  it('merges successive edits and honours unpublish', () => {
    applyCourseEdit('c1', { title: 'Renamed' })
    applyCourseEdit('c1', { isPublished: false })
    const out = catalogCourses(base)
    expect(out[0].title).toBe('Renamed')
    expect(out[0].isPublished).toBe(false)
    expect(publishedCourses(base).map(c => c.id)).toEqual(['c2'])
  })
})

describe('coupon overrides', () => {
  it('deactivates an active coupon and can reactivate a static-expired one', () => {
    expect(validateCoupon('WELCOME20', 10000).ok).toBe(true)
    setCouponOverride('WELCOME20', true, 'admin@cctsrc.test')
    expect(validateCoupon('WELCOME20', 10000).ok).toBe(false)

    // EXPIRED10 is statically expired; an explicit activate override wins
    expect(validateCoupon('EXPIRED10', 10000).ok).toBe(false)
    setCouponOverride('EXPIRED10', false, 'admin@cctsrc.test')
    expect(validateCoupon('EXPIRED10', 10000).ok).toBe(true)
  })
})

describe('admin API (local branch)', () => {
  it('moves an application through the workflow and audits it', async () => {
    writeApplications([sampleApp()])
    await updateApplicationStatus('CCT-2026-TEST1', 'Interview', 'admin@cctsrc.test', 'Called for interview')
    expect(readApplications()[0].status).toBe('Interview')
    const log = await fetchAuditLog()
    expect(log.some(r => r.action === 'application.status' && (r.detail || '').includes('Interview'))).toBe(true)
  })

  it('admitting creates a student with a generated ID', async () => {
    writeApplications([sampleApp({ name: 'Admit Me' })])
    const before = readAdmin().students.length
    const student = await admitApplication('CCT-2026-TEST1', 'admin@cctsrc.test')
    expect(student.id).toMatch(/^CCT\/\d{4}\/\d{4}$/)
    expect(readAdmin().students).toHaveLength(before + 1)
    expect(readAdmin().students[0].name).toBe('Admit Me')
    expect(readApplications()[0].status).toBe('Admitted')
  })

  it('rejects out-of-range grades (zod) and accepts valid ones', async () => {
    const bad = { studentId: 'stu-demo', session: '2025/2026 First Semester', unitCode: 'BTH 101', unitTitle: 'X', units: 3, ca: 150, exam: 60, published: false }
    await expect(saveGrade(bad, 'admin@cctsrc.test')).rejects.toThrow()
    await saveGrade({ ...bad, ca: 30 }, 'admin@cctsrc.test')
    expect(readAdmin().grades.some(g => g.unitCode === 'BTH 101' && g.ca === 30)).toBe(true)
  })

  it('messages land in the inbox and settings merge on save', async () => {
    saveMessageLocal({ type: 'contact', name: 'Visitor', email: 'v@test', body: 'Hello' })
    const msgs = await listMessages()
    expect(msgs.some(m => m.email === 'v@test' && m.status === 'new')).toBe(true)

    await saveSettings({ announcementBar: 'New bar text' }, 'admin@cctsrc.test')
    expect(settingsLocal().announcementBar).toBe('New bar text')
    expect(settingsLocal().contactEmail).toBeTruthy() // untouched keys survive
  })

  it('dashboard counts and orders work without Supabase', async () => {
    writeApplications([sampleApp(), sampleApp({ ref: 'CCT-2026-TEST2' })])
    const counts = await fetchDashboardCounts()
    expect(counts.newApplications).toBe(2)
    expect(counts.students).toBeGreaterThan(0)
    expect(counts.publishedCourses).toBeGreaterThan(0)
    expect(await listOrders()).toEqual([])
  })
})
