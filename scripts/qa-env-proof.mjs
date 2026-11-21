import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file);
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(k in process.env)) process.env[k] = v;
  }
}
loadEnv('.env.e2e');
loadEnv('.env.agent');

const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
const stagingHost = 'qhadntzjzzgnfwktcbpq.supabase.co';
const email = process.env.E2E_STUDENT_LINKED_EMAIL;
const password = process.env.E2E_STUDENT_LINKED_PASSWORD;
if (!email || !password) { console.error('Missing E2E_STUDENT_LINKED creds'); process.exit(2); }

const hosts = new Set();
const urls = [];
function record(url) {
  try {
    const u = new URL(url);
    hosts.add(u.host);
    if (u.host.includes('supabase') || u.host.includes('localhost') || u.host.includes('127.0.0.1')) {
      urls.push(u.origin + u.pathname);
    }
  } catch {}
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on('request', r => record(r.url()));

const result = { baseURL, stagingHost, steps: [], hosts: [], supabaseHosts: [], pass: false, errors: [] };
try {
  await page.goto(baseURL + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);
  result.steps.push({ step: 'homepage', url: page.url(), title: await page.title() });

  await page.goto(baseURL + '/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.getByLabel(/email/i).fill(email);
  const pw = page.getByLabel(/^password$/i);
  if (await pw.count() === 1) await pw.fill(password);
  else await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await page.waitForTimeout(5000);
  result.steps.push({ step: 'login', url: page.url(), title: await page.title() });

  // open portal - try common routes
  for (const route of ['/portal', '/dashboard', '/app', '/portal/dashboard']) {
    try {
      await page.goto(baseURL + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(2500);
      result.steps.push({ step: `portal:${route}`, url: page.url(), title: await page.title() });
      if (!page.url().includes('/login')) break;
    } catch (e) {
      result.errors.push(`route ${route}: ${String(e).slice(0, 120)}`);
    }
  }
} catch (e) {
  result.errors.push(String(e).slice(0, 300));
}

const allHosts = [...hosts].sort();
const supabaseHosts = allHosts.filter(h => h.includes('supabase'));
result.hosts = allHosts;
result.supabaseHosts = supabaseHosts;
result.hasStaging = supabaseHosts.includes(stagingHost);
result.hasOtherSupabase = supabaseHosts.some(h => h !== stagingHost);
result.hasDemoHost = allHosts.some(h => h.includes('demo'));
result.pass = result.hasStaging && !result.hasOtherSupabase && !result.hasDemoHost;

await page.screenshot({ path: 'docs/qa/logs/env-proof.png', fullPage: true }).catch(() => {});
await browser.close();

fs.mkdirSync('docs/qa/logs', { recursive: true });
fs.writeFileSync('docs/qa/logs/env-proof.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify({ pass: result.pass, stagingHostSeen: result.hasStaging, supabaseHosts, otherSupabase: result.hasOtherSupabase, demoHost: result.hasDemoHost, steps: result.steps.map(s=>s.step), errors: result.errors }, null, 2));
process.exit(result.pass ? 0 : 1);
