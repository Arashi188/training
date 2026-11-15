// Manual finance rules from prospectus §3.5 — no payment gateway exists, so
// every figure here is recorded by staff: invoices, receipts, 3–4 interest-free
// installments, scholarship percentages and student balances (ledger).

export type Installment = { dueDate: string; amount: number; paid: boolean }

/** Split a total into 3 or 4 equal, interest-free parts (§3.5). The remainder
 *  (kobo-level rounding) lands on the last part so the parts sum exactly. */
export function splitInstallments(total: number, count: 3 | 4, firstDueIso: string): Installment[] {
  const base = Math.floor(total / count)
  const out: Installment[] = []
  const d = new Date(firstDueIso)
  for (let i = 0; i < count; i += 1) {
    const amount = i === count - 1 ? total - base * (count - 1) : base
    out.push({ dueDate: d.toISOString(), amount, paid: false })
    d.setMonth(d.getMonth() + 1)
  }
  return out
}

/** Receipt numbering: CCT/RCPT/{YYYY}/{0001} (unique in payments). */
export function receiptNumber(year: number, seq: number): string {
  return `CCT/RCPT/${year}/${String(seq).padStart(4, '0')}`
}

/** Invoice numbering: CCT/INV/{YYYY}/{0001} (unique in invoices). */
export function invoiceNumber(year: number, seq: number): string {
  return `CCT/INV/${year}/${String(seq).padStart(4, '0')}`
}

export type LedgerLike = { studentId: string; amount: number }

/** Balance per student from ledger entries: positive = owed, negative = credit. */
export function computeBalances(entries: LedgerLike[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of entries) out[e.studentId] = (out[e.studentId] ?? 0) + e.amount
  return out
}

export function balanceFor(entries: LedgerLike[], studentId: string): number {
  return computeBalances(entries)[studentId] ?? 0
}

/** Invoice status from totals (caller marks void separately). */
export function invoiceStatus(total: number, paid: number): 'unpaid' | 'partial' | 'paid' {
  if (paid <= 0) return 'unpaid'
  if (paid >= total) return 'paid'
  return 'partial'
}

export function netAfterDiscount(subtotal: number, discount: number): number {
  return Math.max(0, subtotal - discount)
}

/** The prospectus scholarships are quarter-percentages of maintenance fees. */
export const SCHOLARSHIP_PERCENTS = [25, 50, 75, 100] as const

export function isValidScholarshipPercent(percent: number): boolean {
  return SCHOLARSHIP_PERCENTS.includes(percent as (typeof SCHOLARSHIP_PERCENTS)[number])
}

/** A student is on hold when any balance is outstanding (§3.5 — diplomas and
 *  transcripts are withheld until settled). */
export function shouldHold(balance: number): boolean {
  return balance > 0
}
