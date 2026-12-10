/**
 * Email-address hint helpers for the signup form.
 *
 * Pure and dependency-free so they can be unit tested and reused:
 * - `suggestEmail` spots common mailbox-provider typos (gmial.com, gamil.com,
 *   gmail.con, yaho.com, hotnail.com, outlok.com, ...) and returns the
 *   corrected address. It is only ever a *suggestion* — the UI always lets the
 *   user keep an intentional custom domain.
 * - `isGmailAddress` drives the tailored "Check Gmail" cue on the
 *   "Check your email" confirmation view.
 */

/** Exact typo -> real domain, for the most common misspellings. */
export const DOMAIN_TYPOS: Record<string, string> = {
  // Gmail
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmal.com': 'gmail.com',
  'googelmail.com': 'googlemail.com',
  // Yahoo
  'yaho.com': 'yahoo.com',
  'yahhoo.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  // Hotmail / Outlook / Live
  'hotnail.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'oloutlook.com': 'outlook.com',
  // Others
  'icoud.com': 'icloud.com',
  'iclould.com': 'icloud.com',
  'icloud.con': 'icloud.com',
  'protonmai.com': 'protonmail.com',
  'protonmail.con': 'protonmail.com',
  'aol.con': 'aol.com',
  'gmx.con': 'gmx.com',
  'mail.con': 'mail.com',
  'yaho.co': 'yahoo.com',
}

/** Well-known mailbox providers used for near-miss (edit distance) matching. */
export const KNOWN_EMAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'gmx.com',
  'mail.com',
  'yandex.com',
  'zoho.com',
]

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const prev = new Array(b.length + 1)
  for (let j = 0; j <= b.length; j++) prev[j] = j
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j]
      prev[j] = Math.min(
        prev[j] + 1, // deletion
        prev[j - 1] + 1, // insertion
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1), // substitution
      )
      diagonal = above
    }
  }
  return prev[b.length]
}

/** Lowercased domain part of an address, or '' when it has none. */
export function emailDomain(raw: string): string {
  const email = String(raw ?? '').trim().toLowerCase()
  const at = email.lastIndexOf('@')
  if (at < 0) return ''
  return email.slice(at + 1)
}

/**
 * Corrected address when `raw` looks like a common provider typo, else null.
 * Returns null for incomplete input, valid providers and custom domains that
 * are not near-misses of a known provider.
 */
export function suggestEmail(raw: string): string | null {
  const email = String(raw ?? '').trim().toLowerCase()
  const m = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(email)
  if (!m) return null
  const domain = m[1]
  const at = email.lastIndexOf('@')
  const local = email.slice(0, at)
  if (!local) return null

  const mapped = DOMAIN_TYPOS[domain]
  if (mapped) return `${local}@${mapped}`
  if (KNOWN_EMAIL_DOMAINS.includes(domain)) return null

  // Near-miss fallback: "homail.com" -> "hotmail.com". Requires a close match
  // against a known provider only, so custom domains stay untouched unless
  // they really are 1-2 edits away from a major provider. The closest known
  // domain wins so a 1-edit typo is never shadowed by a 2-edit provider.
  if (domain.length < 5) return null
  let best: { domain: string; distance: number } | null = null
  for (const known of KNOWN_EMAIL_DOMAINS) {
    const d = levenshtein(domain, known)
    if (d <= 0 || d > 2) continue
    if (!best || d < best.distance) best = { domain: known, distance: d }
  }
  return best ? `${local}@${best.domain}` : null
}

/** True for @gmail.com / @googlemail.com (case-insensitive, tolerant of padding). */
export function isGmailAddress(raw: string): boolean {
  const domain = emailDomain(raw)
  return domain === 'gmail.com' || domain === 'googlemail.com'
}
