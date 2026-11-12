import { describe, expect, it } from 'vitest'
import {
  CLASSIFICATION_INFO,
  checklistForLevel,
  dbStatusToLabel,
  formatStudentId,
  isExpired,
  labelToDbStatus,
  nextStudentSeq,
  reapplyAfter,
  validUntil,
} from './admissions'

describe('checklistForLevel (§2.1)', () => {
  it('returns the certificate, diploma and bachelor lists', () => {
    expect(checklistForLevel('Certificate').map((i) => i.key)).toEqual([
      'form', 'secondary_certificate', 'recommendation', 'interview', 'pledge',
    ])
    expect(checklistForLevel('Diploma').map((i) => i.key)).toEqual([
      'form', 'secondary_certificate', 'recommendation', 'interview', 'pledge',
    ])
    expect(checklistForLevel('Bachelor').map((i) => i.key)).toEqual([
      'form', 'secondary_certificate', 'recommendation', 'personal_statement', 'interview', 'pledge',
    ])
  })

  it('returns the master and PhD lists', () => {
    expect(checklistForLevel('Master').map((i) => i.key)).toEqual([
      'form', 'bachelor_degree', 'transcript', 'recommendation', 'personal_statement',
      'research_proposal', 'interview', 'pledge',
    ])
    expect(checklistForLevel('PhD').map((i) => i.key)).toEqual([
      'form', 'masters_degree', 'transcript', 'recommendation', 'research_proposal',
      'writing_sample', 'interview', 'pledge',
    ])
  })

  it('matches on level prefixes and falls back to the generic list', () => {
    expect(checklistForLevel('bachelor of arts').map((i) => i.key)).toContain('personal_statement')
    expect(checklistForLevel('Doctoral').map((i) => i.key)).toContain('writing_sample')
    expect(checklistForLevel(undefined).map((i) => i.key)).toEqual(['form', 'recommendation', 'interview', 'pledge'])
    expect(checklistForLevel('').length).toBe(4)
  })
})

describe('classification (§2.2)', () => {
  it('documents all four classifications with their conditions', () => {
    expect(Object.keys(CLASSIFICATION_INFO).sort()).toEqual(['conditional', 'denied', 'provisional', 'unconditional'])
    expect(CLASSIFICATION_INFO.provisional.condition).toContain('max 9 credits')
    expect(CLASSIFICATION_INFO.conditional.condition).toContain('GPA (2.5)')
    expect(CLASSIFICATION_INFO.denied.condition).toContain('reapply after one year')
    expect(CLASSIFICATION_INFO.unconditional.condition).toContain('Full registration permitted')
  })
})

describe('one-year validity (§2.2)', () => {
  it('adds exactly one year to the submission date', () => {
    expect(validUntil('2026-01-15T10:00:00.000Z')?.startsWith('2027-01-15')).toBe(true)
    expect(validUntil(undefined)).toBeNull()
  })

  it('flags expired applications against a given clock', () => {
    const now = new Date('2027-01-16T00:00:00.000Z')
    expect(isExpired('2026-01-15T10:00:00.000Z', now)).toBe(true)
    expect(isExpired('2026-06-01T10:00:00.000Z', now)).toBe(false)
    expect(isExpired(undefined, now)).toBe(false)
  })

  it('denied applicants reapply after one year', () => {
    expect(reapplyAfter('2026-03-01T00:00:00.000Z')?.startsWith('2027-03-01')).toBe(true)
  })
})

describe('status mapping', () => {
  it('round-trips every display label through snake_case', () => {
    for (const label of ['Received', 'Under review', 'Documents needed', 'Interview', 'Offer accepted', 'Waitlisted', 'Admitted', 'Not admitted', 'Denied']) {
      const db = labelToDbStatus(label)
      expect(db, label).not.toBeNull()
      expect(dbStatusToLabel(db!)).toBe(label)
    }
  })

  it('rejects unknown statuses', () => {
    expect(labelToDbStatus('Exploded')).toBeNull()
    expect(dbStatusToLabel('exploded')).toBe('exploded')
  })
})

describe('student id format', () => {
  it('uses the default CCT/{YYYY}/{SEQ} pattern with 4 digits', () => {
    expect(formatStudentId(null, 7, new Date('2026-05-01T00:00:00Z'))).toBe('CCT/2026/0007')
    expect(formatStudentId('CCT/{YYYY}/{SEQ}', 42)).toMatch(/^CCT\/\d{4}\/0042$/)
  })

  it('honours custom patterns', () => {
    expect(formatStudentId('CCTSRC-{YYYY}-{SEQ}', 3, new Date('2026-01-01T00:00:00Z'))).toBe('CCTSRC-2026-0003')
  })

  it('derives the next sequence from existing ids', () => {
    expect(nextStudentSeq([])).toBe(1)
    expect(nextStudentSeq(['CCT/2025/0009', 'CCT/2026/0012'])).toBe(13)
    expect(nextStudentSeq(['student-without-number'])).toBe(1)
  })
})
