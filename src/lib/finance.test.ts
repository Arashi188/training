import { describe, expect, it } from 'vitest'
import {
  SCHOLARSHIP_PERCENTS, balanceFor, computeBalances, invoiceNumber, invoiceStatus,
  isValidScholarshipPercent, netAfterDiscount, receiptNumber, shouldHold, splitInstallments,
} from './finance'

describe('splitInstallments (§3.5, 3–4 interest-free parts)', () => {
  it('splits ₦29,000 into three parts that sum exactly', () => {
    const parts = splitInstallments(29000, 3, '2026-01-15T00:00:00.000Z')
    expect(parts).toHaveLength(3)
    expect(parts.map((p) => p.amount)).toEqual([9666, 9666, 9668])
    expect(parts.reduce((s, p) => s + p.amount, 0)).toBe(29000)
    expect(parts.every((p) => !p.paid)).toBe(true)
  })

  it('splits into four parts on request', () => {
    const parts = splitInstallments(24000, 4, '2026-01-15T00:00:00.000Z')
    expect(parts.map((p) => p.amount)).toEqual([6000, 6000, 6000, 6000])
  })

  it('spaces due dates one month apart', () => {
    const parts = splitInstallments(9000, 3, '2026-01-15T00:00:00.000Z')
    expect(parts[0].dueDate.slice(0, 10)).toBe('2026-01-15')
    expect(parts[1].dueDate.slice(0, 10)).toBe('2026-02-15')
    expect(parts[2].dueDate.slice(0, 10)).toBe('2026-03-15')
  })
})

describe('numbering and invoice status', () => {
  it('formats receipt and invoice numbers', () => {
    expect(receiptNumber(2026, 1)).toBe('CCT/RCPT/2026/0001')
    expect(invoiceNumber(2026, 42)).toBe('CCT/INV/2026/0042')
  })

  it('derives unpaid / partial / paid from amounts', () => {
    expect(invoiceStatus(29000, 0)).toBe('unpaid')
    expect(invoiceStatus(29000, 10000)).toBe('partial')
    expect(invoiceStatus(29000, 29000)).toBe('paid')
    expect(invoiceStatus(29000, 30000)).toBe('paid')
  })

  it('applies discounts but never below zero', () => {
    expect(netAfterDiscount(29000, 4000)).toBe(25000)
    expect(netAfterDiscount(29000, 99999)).toBe(0)
  })
})

describe('balances and holds (§3.5)', () => {
  const entries = [
    { studentId: 'a', amount: 29000 },
    { studentId: 'a', amount: -29000 },
    { studentId: 'b', amount: 29000 },
    { studentId: 'b', amount: -10000 },
    { studentId: 'c', amount: 5000 },
    { studentId: 'c', amount: -8000 },
  ]

  it('sums charges minus credits per student', () => {
    expect(computeBalances(entries)).toEqual({ a: 0, b: 19000, c: -3000 })
    expect(balanceFor(entries, 'b')).toBe(19000)
    expect(balanceFor(entries, 'missing')).toBe(0)
  })

  it('holds only when money is owed (credits never hold)', () => {
    expect(shouldHold(balanceFor(entries, 'a'))).toBe(false)
    expect(shouldHold(balanceFor(entries, 'b'))).toBe(true)
    expect(shouldHold(balanceFor(entries, 'c'))).toBe(false) // overpaid — no hold
  })
})

describe('scholarships (§3.5)', () => {
  it('allows only 25 / 50 / 75 / 100 percent', () => {
    expect([...SCHOLARSHIP_PERCENTS]).toEqual([25, 50, 75, 100])
    expect(isValidScholarshipPercent(25)).toBe(true)
    expect(isValidScholarshipPercent(100)).toBe(true)
    expect(isValidScholarshipPercent(30)).toBe(false)
    expect(isValidScholarshipPercent(0)).toBe(false)
    expect(isValidScholarshipPercent(150)).toBe(false)
  })
})
