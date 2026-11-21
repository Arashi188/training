/**
 * Visit a (preview) deployment with Edge headless and record:
 *  - console errors / page errors
 *  - securitypolicyviolation events (CSP)
 *  - failed or blocked requests (requestfailed + HTTP >= 400)
 *
 * Reuses the browser-smoke.mjs approach (channel 'msedge', headless, hard timeout).
 *
 * Run: PREVIEW_URL=https://... node scripts/preview-console-check.mjs
 * Report: docs/qa/preview-console-check.json + .md
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const base = (process.env.PREVIEW_URL || 'http://127.0.0.1:4174').replace(/\/$/, '')
const outDir = path.resolve('docs/qa')
fs.mkdirSync(outDir, { recursive: true })

// Vercel Deployment Protection bypass (never printed or committed).
let bypassSecret = process.env.VERCEL_BYPASS_SECRET || ''
if (!bypassSecret && fs.existsSync(path.join(outDir, 'logs', 'vercel-bypass-secret.txt'))) {
  bypassSecret = fs.readFileSync(path.join(outDir, 'logs', 'vercel-bypass-secret.txt'), 'utf8').trim()
}

const pages = [
  ['home', '/'],
  ['programmes', '/programmes'],
  ['programme-detail', '/programmes/certificate-interfaith-studies'],
  ['courses', '/courses'],
  ['free-preview-lesson', '/learn/introduction-to-chaplaincy/ch-l1'],
  ['login', '/login'],
  ['signup', '/signup'],
  ['apply', '/admissions/apply'],
  ['fees', '/fees'],
  ['privacy', '/privacy'],
  ['not-found', '/__preview_console_check_404__'],
]

const report = {
  url: base,
  runAt: new Date().toISOString(),
  target: process.env.PREVIEW_TARGET || 'local preview proxy (staging build + vercel.json headers)',
  pages: [],
  issues: 0,
}
let browser

const hardTimeout = setTimeout(() => {
  fs.writeFileSync(path.join(outDir, 'preview-console-check.json'), JSON.stringify(report, null, 2))
  console.error('HARD_TIMEOUT after 180000ms')
  try { browser?.close() } catch {}
  process.exit(124)
}, 180000)

try {
  console.log(`Launching msedge headless for ${base}`)
  browser = await chromium.launch({ channel: 'msedge', headless: true, timeout: 20000 })
  const ctx = await browser.newContext({
    ...(bypassSecret ? { extraHTTPHeaders: { 'x-vercel-protection-bypass': bypassSecret } } : {}),
  })
  await ctx.addInitScript(() => {
    window.__cspViolations = []
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__cspViolations.push({
        blockedURI: e.blockedURI, violatedDirective: e.violatedDirective,
        effectiveDirective: e.effectiveDirective, originalPolicy: e.originalPolicy,
        sourceFile: e.sourceFile, lineNumber: e.lineNumber,
      })
    })
  })

  for (const [name, route] of pages) {
    const page = await ctx.newPage()
    const entry = { name, route, consoleErrors: [], pageErrors: [], cspViolations: [], failedRequests: [], httpErrors: [], title: '', finalUrl: '', banner: false }
    page.on('console', (m) => { if (m.type() === 'error') entry.consoleErrors.push(m.text().slice(0, 800)) })
    page.on('pageerror', (e) => entry.pageErrors.push(String(e && e.message || e).slice(0, 800)))
    page.on('requestfailed', (r) => entry.failedRequests.push({ url: r.url().slice(0, 300), error: String(r.failure()?.errorText || '') }))
    page.on('response', (r) => { if (r.status() >= 400) entry.httpErrors.push({ url: r.url().slice(0, 300), status: r.status() }) })
    try {
      await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.waitForTimeout(1500)
      entry.title = await page.title()
      entry.finalUrl = page.url()
      entry.banner = await page.getByTestId('staging-banner').count().then(c => c > 0).catch(() => false)
      const v = await page.evaluate(() => (window).__cspViolations || [])
      entry.cspViolations = v
    } catch (err) {
      entry.pageErrors.push(`NAV_FAIL: ${String(err && err.message || err).slice(0, 800)}`)
    }
    const n = entry.consoleErrors.length + entry.pageErrors.length + entry.cspViolations.length + entry.failedRequests.length + entry.httpErrors.length
    entry.issueCount = n
    report.issues += n
    report.pages.push(entry)
    console.log(`${name}: ${n === 0 ? 'CLEAN' : `${n} issue(s)`}`)
    await page.close()
  }

  await ctx.close()
  await browser.close()
  clearTimeout(hardTimeout)

  fs.writeFileSync(path.join(outDir, 'preview-console-check.json'), JSON.stringify(report, null, 2))
  const md = [
    '# Preview console / CSP check',
    '',
    `- Target: ${report.target}`,
    `- URL: ${base}`,
    `- Run: ${report.runAt}`,
    `- Total issues: ${report.issues}`,
    '',
    '| Page | Console errors | CSP violations | Failed requests | HTTP >=400 | Banner |',
    '|---|---:|---:|---:|---:|:---:|',
    ...report.pages.map(p => `| ${p.name} (${p.route}) | ${p.consoleErrors.length} | ${p.cspViolations.length} | ${p.failedRequests.length} | ${p.httpErrors.length} | ${p.banner ? 'yes' : 'no'} |`),
    '',
    ...report.pages.flatMap(p => {
      const lines = [`## ${p.name} — ${p.route}`, '']
      if (p.consoleErrors.length) lines.push('**Console errors:**', ...p.consoleErrors.map(x => `- ${x}`), '')
      if (p.pageErrors.length) lines.push('**Page errors:**', ...p.pageErrors.map(x => `- ${x}`), '')
      if (p.cspViolations.length) lines.push('**CSP violations:**', ...p.cspViolations.map(x => `- ${x.violatedDirective}: ${x.blockedURI}`), '')
      if (p.failedRequests.length) lines.push('**Failed requests:**', ...p.failedRequests.map(x => `- ${x.url} (${x.error})`), '')
      if (p.httpErrors.length) lines.push('**HTTP >=400:**', ...p.httpErrors.map(x => `- ${x.status} ${x.url}`), '')
      if (!p.issueCount) lines.push('No issues.', '')
      return lines
    }),
  ].join('\n')
  fs.writeFileSync(path.join(outDir, 'preview-console-check.md'), md)
  console.log(`REPORT_WRITTEN issues=${report.issues}`)
  process.exit(report.issues > 0 ? 1 : 0)
} catch (err) {
  clearTimeout(hardTimeout)
  console.error(`CHECK_FAIL: ${err && err.stack ? err.stack : String(err)}`)
  fs.writeFileSync(path.join(outDir, 'preview-console-check.json'), JSON.stringify(report, null, 2))
  try { await browser?.close() } catch {}
  process.exit(1)
}
