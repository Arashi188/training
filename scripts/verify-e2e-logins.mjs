import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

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
loadEnv('.env.agent');
loadEnv('.env.e2e');

const url = process.env.STAGING_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !anon) { console.error('Missing STAGING_SUPABASE_URL/ANON'); process.exit(2); }

const roles = [
  'STUDENT_LINKED','STUDENT_UNLINKED','LECTURER','LECTURER_ASSIGNED','LECTURER_UNASSIGNED',
  'REGISTRAR','ADMISSIONS','FINANCE','CONTENT_EDITOR','SUPER_ADMIN'
];

let allOk = true;
for (const role of roles) {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];
  if (!email || !password) {
    console.log(`${role}: FAIL (missing creds in env)`);
    allOk = false;
    continue;
  }
  try {
    const c = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error || !data?.session) {
      console.log(`${role}: FAIL`);
      allOk = false;
    } else {
      await c.auth.signOut();
      console.log(`${role}: PASS`);
    }
  } catch {
    console.log(`${role}: FAIL`);
    allOk = false;
  }
}
if (!allOk) process.exit(1);
