/** Unambiguous alphabet (no 0/O/1/I/l) for human-friendly credential codes. */
export const CREDENTIAL_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function generateCredentialCode(bytes?: Uint8Array): string {
  const source = bytes && bytes.length >= 12 ? bytes : crypto.getRandomValues(new Uint8Array(12))
  const chars = Array.from(source.slice(0, 12)).map(b => CREDENTIAL_ALPHABET[b % CREDENTIAL_ALPHABET.length]).join('')
  return `CCT-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`
}

export const CREDENTIAL_CODE_PATTERN = /^CCT-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/

export function isValidCredentialCode(code: string): boolean {
  return CREDENTIAL_CODE_PATTERN.test(String(code || '').trim().toUpperCase())
}

/**
 * Verification accepts the wider historical code shape (older credentials may
 * contain 0/O/1/I/l). The server RPC remains the authority on whether a code
 * is a real, active certificate; this guard only rejects obvious junk.
 */
export const VERIFICATION_CODE_PATTERN = /^CCT-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/

export function isVerificationCodeShape(code: string): boolean {
  return VERIFICATION_CODE_PATTERN.test(String(code || '').trim().toUpperCase())
}

/** Average of chapter scores; chapters with no quiz are treated as 100. */
export function computeCourseScore(chapterScores: number[]): number {
  if (!chapterScores.length) return 0
  const total = chapterScores.reduce((sum, s) => sum + (Number.isFinite(s) ? Math.max(0, Math.min(100, s)) : 0), 0)
  return Math.round((total / chapterScores.length) * 100) / 100
}

export function isEligible(completedChapters: number, totalChapters: number, score: number, passMark: number): boolean {
  return totalChapters > 0 && completedChapters === totalChapters && score >= passMark
}

export function scoreNeeded(score: number, passMark: number): number {
  return Math.max(0, Math.round((passMark - score) * 100) / 100)
}
