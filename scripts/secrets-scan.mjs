#!/usr/bin/env node
/**
 * Fails if service-role keys, AI keys, or .env values appear in src/ or dist/.
 * Run: node scripts/secrets-scan.mjs [--dist]
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const args = process.argv.slice(2);
const includeDist = args.includes('--dist');
const scanDirs = [path.join(root, 'src')];
if (includeDist && fs.existsSync(path.join(root, 'dist'))) scanDirs.push(path.join(root, 'dist'));

const envFiles = ['.env', '.env.local', '.env.agent', '.env.e2e', '.env.production', '.env.staging'];
const secretValuePatterns = [];
for (const f of envFiles) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    const key = t.slice(0, i).trim();
    let val = t.slice(i + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (val.length < 16) continue;
    // Supabase anon keys are public by design and are intentionally embedded in
    // the client bundle; do not treat them as leaked secrets.
    const publicKeys = /^(VITE_)?(STAGING_|PROD_)?SUPABASE_ANON_KEY$/i
    if (publicKeys.test(key)) continue;
    // only consider sensitive keys
    if (/SERVICE_ROLE|SECRET|API_KEY|TOKEN|PASSWORD|SUPABASE_.*KEY/i.test(key)) {
      secretValuePatterns.push({ key, val });
    }
  }
}

const patterns = [
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, severity: 'high' },
  { name: 'OpenAI-style key', re: /\bsk-[A-Za-z0-9]{20,}\b/g, severity: 'high' },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{20,}\b/g, severity: 'high' },
  { name: 'Anthropic key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g, severity: 'high' },
];

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { out.push(...walk(full)); continue; }
    if (/\.(ts|tsx|js|jsx|mjs|cjs|json|html|css|map|txt)$/i.test(e.name)) out.push(full);
  }
  return out;
}

/** Supabase anon and service-role keys are both JWTs; only flag service_role. */
function hasServiceRoleJwt(text) {
  const re = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g
  let m
  while ((m = re.exec(text))) {
    try {
      const payload = JSON.parse(Buffer.from(m[0].split('.')[1], 'base64url').toString('utf8'))
      if (payload && payload.role === 'service_role') return true
    } catch {}
  }
  return false
}

const findings = [];
for (const dir of scanDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const file of walk(dir)) {
    const rel = path.relative(root, file).replace(/\\/g, '/');
    const text = fs.readFileSync(file, 'utf8');
    for (const p of patterns) {
      p.re.lastIndex = 0;
      if (p.re.test(text)) findings.push({ file: rel, name: p.name, severity: p.severity });
    }
    if (hasServiceRoleJwt(text)) findings.push({ file: rel, name: 'Supabase service role key (JWT role=service_role)', severity: 'high' });
    for (const s of secretValuePatterns) {
      if (text.includes(s.val)) findings.push({ file: rel, name: `Env secret value leaked (${s.key})`, severity: 'high' });
    }
  }
}

if (findings.length) {
  console.error('SECRETS SCAN FAILED');
  for (const f of findings) console.error(`- [${f.severity}] ${f.file}: ${f.name}`);
  process.exit(1);
}
console.log(`Secrets scan OK (${scanDirs.map(d=>path.relative(root,d)).join(', ')}).`);
