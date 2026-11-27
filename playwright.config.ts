import { defineConfig, devices } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

function loadDotEnv(file: string) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return
  const raw = fs.readFileSync(p, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = value
  }
}

// Load env for local webServer and tests (never commit secrets).
// The example file contains placeholder values (including E2E_BASE_URL), so it
// must only be used as a fallback when no real .env.e2e exists.
loadDotEnv('.env.e2e')
loadDotEnv('.env.agent')
if (!fs.existsSync(path.resolve(process.cwd(), '.env.e2e'))) {
  loadDotEnv('.env.e2e.example')
}

const PORT = Number(process.env.E2E_PORT || 4173)
const baseURL = process.env.E2E_BASE_URL || `http://localhost:${PORT}`
if (/training-azure-ten\.vercel\.app/i.test(baseURL)) {
  throw new Error('E2E_BASE_URL must not point to production (training-azure-ten.vercel.app). Use staging/local only.')
}

const hasEdge = fs.existsSync('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe') || fs.existsSync('C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe')
const channel = process.env.PLAYWRIGHT_CHANNEL || (hasEdge ? 'msedge' : 'chrome')

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 1,
  workers: process.env.CI ? 1 : 1,
  timeout: 60_000,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'docs/qa/playwright-report', open: 'never' }],
  ],
  outputDir: 'docs/qa/test-results',
  use: {
    baseURL,
    // Optional Vercel Deployment Protection bypass for automated preview runs.
    ...(process.env.E2E_VERCEL_BYPASS
      ? { extraHTTPHeaders: { 'x-vercel-protection-bypass': process.env.E2E_VERCEL_BYPASS } }
      : {}),
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    channel,
  },
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: `npm run dev -- --host 127.0.0.1 --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'mobile-390',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 }, channel },
      dependencies: ['setup'],
      testIgnore: /.*\.setup\.ts|preview-signin\.spec\.ts/,
    },
    {
      name: 'desktop-1440',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, channel },
      dependencies: ['setup'],
      testIgnore: /.*\.setup\.ts|preview-signin\.spec\.ts/,
    },
    // Self-contained specs (e.g. preview sign-in) log in themselves; running
    // the shared role setup first would only add flaky duplicate logins.
    {
      name: 'preview-mobile',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 }, channel },
      testMatch: /preview-signin\.spec\.ts/,
    },
    {
      name: 'preview-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, channel },
      testMatch: /preview-signin\.spec\.ts/,
    },
  ],
})
