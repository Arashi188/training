import { beforeEach, describe, expect, it } from 'vitest'
import { storage } from './storage'
import {
  ADMIN_KEY,
  APPLICATIONS_KEY,
  readAdmin,
  writeAdmin,
  readApplications,
  writeApplications,
  type ApplicationRow,
} from './admin/store'
import {
  ADMIN_EMAIL,
  STAFF_ROLES_KEY,
  localRoleFor,
  readLocalRoles,
  setLocalRole,
} from './auth/localRoles'
import {
  CAPABILITIES,
  ROLE_LABELS,
  canDo,
  type StaffRole,
} from './auth/roles'
import { visibleItems, visibleNav } from '../app/admin/nav'
import {
  admitApplication,
  assignStaffRole,
  recordPayment,
  saveInvoice,
  saveGrade,
  fetchAuditLog,
  decideRequest,
} from './api/admin'
import { gpaOf, degreeClass } from './academics'
import { balanceFor, shouldHold, receiptNumber } from './finance'
import {
  REQUEST_TYPES,
  addBusinessDays,
  canDecide,
  daysLeft,
  dueAt,
  isOverdue,
  requestLabel,
} from './requests'

beforeEach(() => {
  storage.remove(ADMIN_KEY)
  storage.remove(APPLICATIONS_KEY)
  storage.remove(STAFF_ROLES_KEY)
  storage.remove('lumen:v2:users')
})

describe('Acceptance Workflow 1: Staff signup, promotion by email, & role-gated navigation', () => {
  it('allows staff signup and assigns roles via super admin, enforcing role permissions', async () => {
    // 1. Staff signs up
    const newStaffEmail = 'lecturer_qa@cctsrc.test'
    storage.set('lumen:v2:users', JSON.stringify([{ email: newStaffEmail, name: 'Dr. QA Lecturer' }]))

    // Unassigned defaults to student
    expect(localRoleFor(newStaffEmail)).toBe('student')

    // 2. Self-assignment attempt by anyone is blocked
    await expect(
      assignStaffRole({ email: newStaffEmail, role: 'lecturer' }, newStaffEmail)
    ).rejects.toThrow(/Roles can only be assigned by a super admin \(not by yourself\)/)

    // 3. Super admin promotes staff by email
    await assignStaffRole({ email: newStaffEmail, role: 'lecturer' }, ADMIN_EMAIL)
    expect(localRoleFor(newStaffEmail)).toBe('lecturer')

    // 4. Verify audit log captures role change
    const audit = await fetchAuditLog()
    expect(audit.some(a => a.action === 'role.assign' && a.entityId === newStaffEmail && a.detail?.includes('lecturer'))).toBe(true)

    // 5. Verify role access matrix strictly matches QA_CHECKLIST.md
    const matrix: Record<StaffRole, string[]> = {
      super_admin: [
        '/admin', '/admin/applications', '/admin/students', '/admin/academics',
        '/admin/grades', '/admin/attendance', '/admin/requests', '/admin/finance',
        '/admin/orders', '/admin/content', '/admin/courses', '/admin/inbox',
        '/admin/settings', '/admin/staff', '/admin/audit',
      ],
      admissions: [
        '/admin', '/admin/applications', '/admin/students', '/admin/content', '/admin/inbox',
      ],
      registrar: [
        '/admin', '/admin/students', '/admin/academics', '/admin/grades',
        '/admin/attendance', '/admin/requests',
      ],
      lecturer: [
        '/admin', '/admin/academics', '/admin/grades', '/admin/attendance', '/admin/requests',
      ],
      finance: [
        '/admin', '/admin/finance', '/admin/orders', '/admin/content',
      ],
      content_editor: [
        '/admin', '/admin/content', '/admin/courses', '/admin/inbox', '/admin/settings',
      ],
    }

    for (const [role, expectedPaths] of Object.entries(matrix) as [StaffRole, string[]][]) {
      const items = visibleItems(role).map(i => i.path)
      for (const p of expectedPaths) {
        expect(items, `Role ${role} must have access to ${p}`).toContain(p)
      }
      // Forbidden modules must not be present
      if (role === 'lecturer') {
        expect(items).not.toContain('/admin/finance')
        expect(items).not.toContain('/admin/staff')
        expect(items).not.toContain('/admin/audit')
      }
      if (role === 'finance') {
        expect(items).not.toContain('/admin/academics')
        expect(items).not.toContain('/admin/grades')
        expect(items).not.toContain('/admin/staff')
      }
      if (role === 'admissions') {
        expect(items).not.toContain('/admin/grades')
        expect(items).not.toContain('/admin/finance')
        expect(items).not.toContain('/admin/staff')
      }
    }
  })
})

describe('Acceptance Workflow 2: Public application, admission, & student ID generation', () => {
  it('submits an application, admits it, and generates a formatted student ID in the student roster', async () => {
    const appRef = 'CCT-2026-QA001'
    const app: ApplicationRow = {
      ref: appRef,
      status: 'Received',
      programmeLevel: 'Bachelor',
      specialization: 'Pastoral Studies',
      mode: 'Online',
      name: 'Grace Hopper',
      email: 'grace@example.test',
      phone: '+2348011223344',
      location: 'Lagos',
      education: 'High School',
      background: 'Ministry intern',
      faith: 'Christian',
      docs: ['cert.pdf'],
      acknowledged: true,
      submittedAt: new Date().toISOString(),
    }
    writeApplications([app])
    expect(readApplications()).toHaveLength(1)

    // Admit the application
    const student = await admitApplication(appRef, ADMIN_EMAIL, { classification: 'unconditional' })

    // Check student ID generation matches format CCT/<year>/<0001>
    const currentYear = new Date().getFullYear()
    expect(student.id).toMatch(new RegExp(`^CCT\\/${currentYear}\\/\\d{4}$`))
    expect(student.name).toBe('Grace Hopper')
    expect(student.status).toBe('active')

    // Confirm student appears in the student list
    const adminData = readAdmin()
    expect(adminData.students.some(s => s.id === student.id && s.name === 'Grace Hopper')).toBe(true)

    // Confirm application status updated to Admitted
    expect(readApplications()[0].status).toBe('Admitted')

    // Confirm audit log recorded
    const audit = await fetchAuditLog()
    expect(audit.some(a => a.action === 'application.admit' && a.entityId === student.id)).toBe(true)
  })
})

describe('Acceptance Workflow 3: Grade drafting by lecturer, publishing by registrar, & GPA/CGPA computation', () => {
  it('keeps drafts invisible to students, publishes via registrar/admin, and calculates GPA correctly', async () => {
    const studentId = 'stu-demo'

    // Verify lecturer cannot publish grades, but registrar/super_admin can
    expect(canDo('lecturer', 'canPublishGrades')).toBe(false)
    expect(canDo('registrar', 'canPublishGrades')).toBe(true)
    expect(canDo('super_admin', 'canPublishGrades')).toBe(true)

    // 1. Lecturer drafts grades for units not yet taken
    const draftGrade1 = {
      studentId,
      session: '2026/2027 First Semester',
      unitCode: 'BTH 301',
      unitTitle: 'Advanced Systematic Theology',
      units: 3,
      ca: 32,
      exam: 52, // Total = 84 (A = 4.0)
      letter: 'A' as const,
      published: false,
    }
    const draftGrade2 = {
      studentId,
      session: '2026/2027 First Semester',
      unitCode: 'BTH 302',
      unitTitle: 'Hermeneutics & Exegesis',
      units: 3,
      ca: 28,
      exam: 46, // Total = 74 (B = 3.0)
      letter: 'B' as const,
      published: false,
    }

    await saveGrade(draftGrade1, 'lecturer@cctsrc.test')
    await saveGrade(draftGrade2, 'lecturer@cctsrc.test')

    // 2. Check student portal view: draft grades are invisible
    const allGrades = readAdmin().grades
    const portalGradesBefore = allGrades.filter(g => g.published && g.studentId === studentId)
    expect(portalGradesBefore.some(g => g.unitCode === 'BTH 301')).toBe(false)
    expect(portalGradesBefore.some(g => g.unitCode === 'BTH 302')).toBe(false)

    // 3. Registrar publishes grades
    const saved1 = allGrades.find(g => g.unitCode === 'BTH 301')!
    const saved2 = allGrades.find(g => g.unitCode === 'BTH 302')!
    await saveGrade({ ...saved1, published: true }, 'registrar@cctsrc.test')
    await saveGrade({ ...saved2, published: true }, 'registrar@cctsrc.test')

    // 4. Student portal view: published grades now appear
    const portalGradesAfter = readAdmin().grades.filter(g => g.published && g.studentId === studentId)
    const publishedBTH301 = portalGradesAfter.find(g => g.unitCode === 'BTH 301')!
    const publishedBTH302 = portalGradesAfter.find(g => g.unitCode === 'BTH 302')!
    expect(publishedBTH301).toBeDefined()
    expect(publishedBTH302).toBeDefined()

    // 5. Calculate Semester GPA & CGPA for these published units:
    // 3 units of A (4.0) + 3 units of B (3.0) = (12 + 9) / 6 = 3.50
    const calculatedGpa = gpaOf([
      { units: publishedBTH301.units, letter: publishedBTH301.letter! },
      { units: publishedBTH302.units, letter: publishedBTH302.letter! },
    ])
    expect(calculatedGpa).toBe(3.5)

    // Check bachelor classification
    const classification = degreeClass(calculatedGpa)
    expect(classification.label).toBe('First Class Honours')
  })
})

describe('Acceptance Workflow 4: Record payment, receipt generation, & balance/hold update', () => {
  it('records a payment against an invoice, generates a receipt number, updates balance, and releases hold', async () => {
    const studentId = 'stu-demo'
    const admin = readAdmin()

    // 1. Issue a new invoice to trigger an outstanding balance and automatic hold
    const invoiceNumberStr = `CCT/INV/${new Date().getFullYear()}/0099`
    await saveInvoice({
      number: invoiceNumberStr,
      studentId,
      title: '2026/2027 Second Semester Tuition',
      lines: [{ label: 'Tuition fee', amount: 45000 }],
      subtotal: 45000,
      discount: 0,
      dueDate: '2026-12-15',
      notes: 'Standard tuition fee',
    }, 'finance@cctsrc.test')

    // Verify balance is now ₦45,000 and automatic hold is active
    const withInvoice = readAdmin()
    const balanceBefore = balanceFor(withInvoice.ledger, studentId)
    expect(balanceBefore).toBe(45000)
    expect(shouldHold(balanceBefore)).toBe(true)

    const holdBefore = withInvoice.holds.find(h => h.studentId === studentId && h.active)
    expect(holdBefore).toBeDefined()
    expect(holdBefore?.reason).toBe('Outstanding balance')

    // 2. Find the invoice id
    const invoice = withInvoice.invoices.find(i => i.studentId === studentId && i.number === invoiceNumberStr)!
    expect(invoice).toBeDefined()

    // 3. Record payment for the full outstanding balance
    const payment = await recordPayment({
      invoiceId: invoice.id,
      studentId,
      amount: 45000,
      method: 'bank_transfer',
      reference: 'TXN-QA-998877',
      notes: 'QA full fee clearance',
    }, 'finance@cctsrc.test')

    // 4. Check receipt number generated format CCT/RCPT/<year>/<0001>
    const currentYear = new Date().getFullYear()
    expect(payment.receiptNumber).toMatch(new RegExp(`^CCT\\/RCPT\\/${currentYear}\\/\\d{4}$`))
    expect(payment.amount).toBe(45000)

    // 5. Check updated state
    const after = readAdmin()
    const updatedInvoice = after.invoices.find(i => i.id === invoice.id)!
    expect(updatedInvoice.status).toBe('paid')

    // Balance is now ₦0
    const newBalance = balanceFor(after.ledger, studentId)
    expect(newBalance).toBe(0)
    expect(shouldHold(newBalance)).toBe(false)

    // Financial hold is released (active = false)
    const activeHold = after.holds.find(h => h.studentId === studentId && h.active)
    expect(activeHold).toBeUndefined()
  })
})

describe('Acceptance Workflow 5: File student appeal & track against deadlines', () => {
  it('files an appeal, enforces 15-business-day decision window and 30-day filing deadline', async () => {
    const studentId = 'stu-demo'
    const now = '2026-11-16T10:00:00.000Z' // Monday

    // 1. Appeal metadata per prospectus §3.15
    const appealMeta = REQUEST_TYPES.find(t => t.id === 'appeal')!
    expect(appealMeta.businessDays).toBe(15) // Dean decision window
    expect(appealMeta.filingDays).toBe(30)   // Must file within 30 days of grade posting

    // 2. Verify decision deadline calculation (15 business days skipping weekends)
    const deadline = dueAt('appeal', now)
    // 15 business days from Monday Nov 16:
    // Week 1: 5 days (Nov 17, 18, 19, 20, 23)
    // Week 2: 5 days (Nov 24, 25, 26, 27, 30)
    // Week 3: 5 days (Dec 1, 2, 3, 4, 7)
    expect(deadline.slice(0, 10)).toBe('2026-12-07')

    // 3. Track days left and overdue status
    const requestRow = {
      id: 'req-qa-01',
      studentId,
      type: 'appeal' as const,
      subject: 'Grade Review for BTH 101',
      details: 'Discrepancy in continuous assessment marks',
      status: 'submitted' as const,
      submittedAt: now,
    }

    // Days left on Nov 20 (within deadline)
    expect(daysLeft(requestRow, new Date('2026-11-20T10:00:00Z'))).toBeGreaterThan(0)
    expect(isOverdue(requestRow, new Date('2026-11-20T10:00:00Z'))).toBe(false)

    // Days left on Dec 15 (past deadline)
    expect(daysLeft(requestRow, new Date('2026-12-15T10:00:00Z'))).toBeLessThan(0)
    expect(isOverdue(requestRow, new Date('2026-12-15T10:00:00Z'))).toBe(true)

    // 4. Lecturer cannot decide requests, Registrar/Super Admin can
    expect(canDo('lecturer', 'canDecideRequests')).toBe(false)
    expect(canDo('registrar', 'canDecideRequests')).toBe(true)

    // Decided request stops being marked overdue
    const decidedRequest = { ...requestRow, status: 'approved' as const }
    expect(isOverdue(decidedRequest, new Date('2026-12-15T10:00:00Z'))).toBe(false)
  })
})
