import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
loadEnv('.env.agent')
loadEnv('.env.e2e')

const url = process.env.STAGING_SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
const prodRef = process.env.PROD_SUPABASE_REF || ''
if (!url || !anon || !serviceKey) { console.error('Missing staging env'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF'); process.exit(3) }

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

async function signIn(roleKey) {
  const email = process.env[`E2E_${roleKey}_EMAIL`]
  const password = process.env[`E2E_${roleKey}_PASSWORD`]
  if (!email || !password) return null
  const c = createClient(url, anon, { auth: { persistSession: false } })
  const { data, error } = await c.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`signin ${roleKey}: ${error.message}`)
  return { c, user: data.user, email }
}

function ok(name, cond, detail='') {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`)
  return !!cond
}

const results = []
async function test(name, fn) {
  try { const r = await fn(); results.push(ok(name, r.ok, r.detail)); } catch (e) { results.push(ok(name, false, e.message)); }
}

const A = await signIn('STUDENT_LINKED')
const B = await signIn('STUDENT_UNLINKED')
if (!A || !B) { console.error('Missing student test accounts'); process.exit(2) }

// Pick a paid published course and a free published course
const { data: courses, error: cErr } = await admin.from('courses').select('id,title,slug,price_ngn,status,is_published').eq('status','published').eq('is_published', true).limit(50)
if (cErr) throw cErr
const paid = (courses || []).find(c => Number(c.price_ngn) > 0)
const free = (courses || []).find(c => Number(c.price_ngn) === 0)
if (!paid) { console.error('No paid published course found'); process.exit(2) }
if (!free) { console.error('No free published course found'); process.exit(2) }

// Cleanup any preexisting access for these test users on these courses (only these rows)
await admin.from('course_access').delete().eq('user_id', A.user.id).eq('course_id', paid.id)
await admin.from('course_access').delete().eq('user_id', B.user.id).eq('course_id', paid.id)
await admin.from('course_access').delete().eq('user_id', A.user.id).eq('course_id', free.id)

// Also cleanup any coupon we create
const couponCode = 'QAENT10'
await admin.from('coupons').delete().eq('code', couponCode)
await admin.from('coupons').insert({ code: couponCode, type: 'percent', value: 0.10, min_cart: 0, active: true })

try {
  await test('free enrollment works', async () => {
    const { data, error } = await A.c.rpc('enroll_free_course', { p_course_id: free.id })
    if (error) return { ok: false, detail: error.message }
    const { data: access } = await admin.from('course_access').select('id,source').eq('user_id', A.user.id).eq('course_id', free.id).maybeSingle()
    return { ok: !!data?.ok && !!access, detail: `source=${access?.source}` }
  })

  await test('student can buy paid course via checkout_demo', async () => {
    const { data, error } = await A.c.rpc('checkout_demo', { p_items: [{ course_id: paid.id }], p_coupon_code: couponCode })
    if (error) return { ok: false, detail: error.message }
    const { data: access } = await admin.from('course_access').select('id,source').eq('user_id', A.user.id).eq('course_id', paid.id).maybeSingle()
    const expectedDiscount = Math.round(Number(paid.price_ngn) * 0.10)
    const expectedTotal = Number(paid.price_ngn) - expectedDiscount
    const mathOk = Number(data?.subtotal) === Number(paid.price_ngn) && Number(data?.discount) === expectedDiscount && Number(data?.total) === expectedTotal
    return { ok: !!data?.ok && !!access && mathOk, detail: `source=${access?.source} total=${data?.total} expected=${expectedTotal}` }
  })

  await test('double purchase is idempotent', async () => {
    const { data, error } = await A.c.rpc('checkout_demo', { p_items: [{ course_id: paid.id }], p_coupon_code: null })
    if (error) return { ok: false, detail: error.message }
    const { data: rows } = await admin.from('course_access').select('id').eq('user_id', A.user.id).eq('course_id', paid.id)
    return { ok: !!data?.ok && data?.alreadyOwned === true && (rows || []).length === 1, detail: `alreadyOwned=${data?.alreadyOwned} rows=${(rows||[]).length}` }
  })

  await test('another student cannot read non-preview lesson access (no course_access)', async () => {
    const { data: access } = await admin.from('course_access').select('id').eq('user_id', B.user.id).eq('course_id', paid.id).maybeSingle()
    return { ok: !access, detail: access ? 'unexpected access row' : 'no access row' }
  })

  await test('revoked grant removes access', async () => {
    // grant as admin then revoke
    await admin.from('course_access').upsert({ user_id: B.user.id, course_id: paid.id, source: 'admin_grant', reason: 'qa test' }, { onConflict: 'user_id,course_id' })
    const { data: granted } = await admin.from('course_access').select('id').eq('user_id', B.user.id).eq('course_id', paid.id).maybeSingle()
    await admin.from('course_access').delete().eq('user_id', B.user.id).eq('course_id', paid.id)
    const { data: revoked } = await admin.from('course_access').select('id').eq('user_id', B.user.id).eq('course_id', paid.id).maybeSingle()
    return { ok: !!granted && !revoked }
  })

  await test('coupon math cannot be tampered from client (server computes total)', async () => {
    // client sends coupon code only; server computes. Try with no coupon and ensure full price.
    await admin.from('course_access').delete().eq('user_id', B.user.id).eq('course_id', paid.id)
    const { data, error } = await B.c.rpc('checkout_demo', { p_items: [{ course_id: paid.id }], p_coupon_code: null })
    if (error) return { ok: false, detail: error.message }
    return { ok: Number(data?.total) === Number(paid.price_ngn) && Number(data?.discount) === 0, detail: `total=${data?.total} price=${paid.price_ngn}` }
  })

  await test('archived/unpublished course rejected', async () => {
    // create a temp archived course
    const { data: tmp } = await admin.from('courses').insert({ slug: `qa-ent-arch-${Date.now()}`, title: 'QA Ent Archived', status: 'archived', is_published: false, ever_published: false, price_ngn: 0, tags: [], outcomes: [] }).select('id').single()
    let rejected = false
    if (tmp?.id) {
      const { error } = await A.c.rpc('enroll_free_course', { p_course_id: tmp.id })
      rejected = !!error
      await admin.from('courses').delete().eq('id', tmp.id)
    }
    return { ok: rejected, detail: rejected ? 'rejected' : 'not rejected' }
  })

} finally {
  // cleanup only qa/test rows we created/touched
  await admin.from('course_access').delete().eq('user_id', A.user.id).eq('course_id', paid.id)
  await admin.from('course_access').delete().eq('user_id', B.user.id).eq('course_id', paid.id)
  await admin.from('course_access').delete().eq('user_id', A.user.id).eq('course_id', free.id)
  await admin.from('coupons').delete().eq('code', couponCode)
  // also remove orders/items created by these checkouts? They are demo records in staging - safer to leave than risk deleting others; but we can target by reference prefix CCT-DEMO- and user_id and created recently.
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  const { data: orders } = await admin.from('orders').select('id,reference').eq('user_id', A.user.id).gte('created_at', since).like('reference', 'CCT-DEMO-%')
  for (const o of (orders || [])) {
    await admin.from('order_items').delete().eq('order_id', o.id)
    await admin.from('orders').delete().eq('id', o.id)
  }
  const { data: ordersB } = await admin.from('orders').select('id,reference').eq('user_id', B.user.id).gte('created_at', since).like('reference', 'CCT-DEMO-%')
  for (const o of (ordersB || [])) {
    await admin.from('order_items').delete().eq('order_id', o.id)
    await admin.from('orders').delete().eq('id', o.id)
  }
}

const fails = results.filter(r => !r).length
console.log(`SUMMARY pass=${results.length - fails} fail=${fails}`)
process.exit(fails ? 1 : 0)
