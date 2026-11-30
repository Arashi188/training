import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Step 3 guard: direct browser storage writes are only allowed in specific
 * modules/categories. Canonical data must go through dataGuard/server paths.
 */

const ROOT = path.resolve(__dirname, '../..')
const SRC = path.join(ROOT, 'src')

const ALLOWED_FILES = new Set([
  'src/lib/storage.ts', // low-level wrapper; no canonical fallback logic here
  'src/lib/dataGuard.ts',
  'src/lib/dataGuard.scan.test.ts',
  'src/lib/offlineQueue.ts', // sync queue (allowed, must be visible not-yet-synced)
  'src/lib/offlineQueue.test.ts',
  'src/lib/api/notifications.ts', // local study-reminder preference cache; server sync is best-effort
  'src/lib/speech/voicePrefs.ts', // voice preferences
  'src/lib/admin/courseDrafts.ts', // device-local drafts (must be labeled in UI)
  'src/store/useLmsStore.ts', // guest cart + UI prefs + local progress/quiz cache; sync queue handles server sync
  'src/features/reader/ReadAloudPlayer.tsx', // per-lesson resume/UI preference
  'src/app/layouts.tsx', // UI dismissals (bar/cookie)
  'src/lib/auth/AuthService.ts', // demo/local auth backend only; guarded by env
  'src/lib/auth/seedDemo.ts',
  'src/lib/auth/seedDemo.test.ts',
  'src/features/app/AccountPage.tsx', // local export/reset UI; no canonical server fallback
  'src/pages/AdmissionsPages.tsx', // cct:apply-draft allowed; cct:applications local fallback guarded by canUseCanonicalLocalFallback() (demo only)
  'src/lib/api/notes.ts', // offline-only reflection-note cache, queued to server
  'src/lib/api/notes.test.ts',
])

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full)
  }
  return out
}

function rel(p: string) { return path.relative(ROOT, p).replace(/\\/g, '/') }

describe('dataGuard localStorage scan', () => {
  it('has no direct browser storage/cct:admin writes outside allowed modules', () => {
    const files = walk(SRC)
    const offenders: { file: string; line: number; text: string }[] = []
    const patterns = [
      /localStorage\s*\.\s*(setItem|removeItem|clear)\s*\(/,
      /sessionStorage\s*\.\s*(setItem|removeItem|clear)\s*\(/,
      /localStorage\s*\[[^\]]+\]\s*=/,
      /sessionStorage\s*\[[^\]]+\]\s*=/,
    ]
    const allowedKeyPatterns = [
      /cct:bar/, /cct:cookie/, /cct:apply-draft/, /cctsrc:voice:/, /lumen:v2:/, /lumen:sync:queue/, /cct:admin:course-draft:/, /cct:notes:/,
      /DRAFT_KEY/, /\bDRAFT\b/, /VOICE_PREF/, /SYNC_QUEUE/,
    ]
    const canonicalOffenderHints = [/cct:applications/, /cct:admin:v1/, /APPLICATIONS_KEY/, /\bwriteApps\b/, /\breadApps\b/]
    const cctAdminWrite = /(['"])cct:admin:v1\1/

    for (const file of files) {
      const r = rel(file)
      if (ALLOWED_FILES.has(r)) continue
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      lines.forEach((line, i) => {
        const isWrite = patterns.some(p => p.test(line))
        const isCctAdmin = cctAdminWrite.test(line) && /(setItem|removeItem|writeJSON|storage\.set|localStorage)/.test(line)
        if (!(isWrite || isCctAdmin)) return
        const hasCanonicalHint = canonicalOffenderHints.some(p => p.test(line))
        if (!hasCanonicalHint && allowedKeyPatterns.some(p => p.test(line))) return
        offenders.push({ file: r, line: i + 1, text: line.trim().slice(0, 180) })
      })
    }

    expect(offenders, `Direct browser-storage/cct:admin writes found outside allowed modules:\n${offenders.map(o => `${o.file}:${o.line} ${o.text}`).join('\n')}`).toEqual([])
  })
})
