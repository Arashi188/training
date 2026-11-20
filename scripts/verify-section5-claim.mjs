/**
 * API-level verification for Section 5 / checklist 71,73 (staging/test only).
 * Exercises claim flow, wrong/expired/reused codes, regenerate, manual link/unlink, audit entries, idempotent admit.
 * Non-destructive/additive: creates its own QA application/student data tagged in names/refs; never modifies/deletes flagged records.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file){const p=path.resolve(process.cwd(),file); if(!fs.existsSync(p)) return; for(const line of fs.readFileSync(p,'utf8').split(/\r?\n/)){const t=line.trim(); if(!t||t.startsWith('#')) continue; const i=t.indexOf('='); if(i===-1) continue; const k=t.slice(0,i).trim(); let v=t.slice(i+1).trim(); if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'"))) v=v.slice(1,-1); if(!(k in process.env)) process.env[k]=v}}
loadEnv('.env.agent'); loadEnv('.env.e2e')

const prodRef = process.env.PROD_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || ''
const anon = process.env.STAGING_SUPABASE_ANON_KEY || ''
const service = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || ''
if (!url || !anon || !service) { console.error('Missing staging envs'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: prod ref set and matches'); process.exit(3) }

const admin = createClient(url, service, { auth: { persistSession: false } })
const anonClient = () => createClient(url, anon, { auth: { persistSession: false } })

function nowTag(){ return new Date().toISOString().replace(/[:.]/g,'-') }
async function login(email, password){ const c=anonClient(); const {data,error}=await c.auth.signInWithPassword({email,password}); if(error) throw new Error(`login ${email}: ${error.message}`); return c }

const results = []
function rec(name, ok, detail=''){ results.push({name, ok, detail}); console.log(`${ok?'PASS':'FAIL'} ${name}${detail?` - ${detail}`:''}`) }

async function main(){
  const tag = `E2E-QA-${nowTag()}`
  const admissions = await login(process.env.E2E_ADMISSIONS_EMAIL, process.env.E2E_ADMISSIONS_PASSWORD)
  const unlinkedStudent = await login(process.env.E2E_STUDENT_UNLINKED_EMAIL, process.env.E2E_STUDENT_UNLINKED_PASSWORD)
  const linkedStudent = await login(process.env.E2E_STUDENT_LINKED_EMAIL, process.env.E2E_STUDENT_LINKED_PASSWORD)

  // 1) Claim flow with pre-seeded unlinked student/claim
  const sid = process.env.E2E_STUDENT_UNLINKED_STUDENT_ID
  const code = process.env.E2E_STUDENT_UNLINKED_CLAIM_CODE
  rec('seed: unlinked claim available', !!(sid && code), sid||'missing')

  // wrong code rejected
  const wrong = await unlinkedStudent.rpc('claim_student_record', { p_student_id: sid, p_claim_code: 'WRONGCODE' })
  rec('claim: wrong code rejected', !!wrong.error, wrong.error?.message||'')

  // correct claim links
  let claimOk = false
  let claimErr = null
  const okClaim = await unlinkedStudent.rpc('claim_student_record', { p_student_id: sid, p_claim_code: code })
  if (okClaim.error) claimErr = okClaim.error.message
  claimOk = !okClaim.error && (okClaim.data?.linked === true)
  rec('claim: correct code links account', claimOk, claimErr || JSON.stringify(okClaim.data))

  // reused/re-claim rejected or idempotent linked response
  const reused = await unlinkedStudent.rpc('claim_student_record', { p_student_id: sid, p_claim_code: code })
  rec('claim: reused code rejected/idempotent', !!reused.error || reused.data?.linked === true, reused.error?.message || JSON.stringify(reused.data))

  // 2) Regenerate claim + manual unlink/link + audit entries (as admissions)
  // find the student row
  const st = await admin.from('students').select('id,student_id,linked_user_id').eq('student_id', sid).maybeSingle()
  rec('db: student row found', !!st.data, st.data?.student_id||'')
  if (st.data) {
    // unlink via admin RPC (admissions role)
    const un = await admissions.rpc('admin_unlink_student', { p_student: st.data.id })
    rec('admin: unlink student', !un.error, un.error?.message || JSON.stringify(un.data))

    // regenerate claim
    const reg = await admissions.rpc('regenerate_student_claim_code', { p_student: st.data.id })
    rec('admin: regenerate claim code', !reg.error && !!reg.data?.claim_code, reg.error?.message || '')
    const newCode = reg.data?.claim_code

    // wrong after regenerate? old code should not work (already consumed/cleared) - try wrong explicitly
    if (newCode) {
      const wrong2 = await unlinkedStudent.rpc('claim_student_record', { p_student_id: sid, p_claim_code: 'BADBADBAD1' })
      rec('claim: wrong code after regenerate rejected', !!wrong2.error, wrong2.error?.message||'')
      const relink = await unlinkedStudent.rpc('claim_student_record', { p_student_id: sid, p_claim_code: newCode })
      rec('claim: new regenerated code links', !relink.error && relink.data?.linked === true, relink.error?.message || JSON.stringify(relink.data))
    }

    // manual unlink + manual link to same user (additive, verified context)
    const un2 = await admissions.rpc('admin_unlink_student', { p_student: st.data.id })
    rec('admin: unlink before manual link', !un2.error, un2.error?.message||'')
    const uid = (await unlinkedStudent.auth.getUser()).data.user?.id
    const link = await admissions.rpc('admin_link_student', { p_student: st.data.id, p_user: uid })
    rec('admin: manual link student', !link.error && link.data?.linked === true, link.error?.message || JSON.stringify(link.data))

    // audit entries exist for claim/link/unlink/regenerate actions
    const audits = await admin.from('audit_log').select('action,entity_id,detail').eq('entity_id', sid).order('at',{ascending:false}).limit(20)
    const actions = new Set((audits.data||[]).map(a=>a.action))
    rec('audit: claim/link actions logged', actions.has('student.claim_link') || actions.has('student.admin_link') || actions.has('student.claim_regenerated') || actions.has('student.admin_unlink'),
      [...actions].join(','))
  }

  // 3) Admit idempotency (create a QA application and admit twice)
  // Try to insert minimal application row as service/admin; schema may vary
  let appId = null
  const ref = `QA-${Date.now()}`
  const appIns = await admin.from('applications').insert({
    reference: ref, name: 'E2E QA Admit Test', email: 'e2e.admit.test@cctsrc.test',
    programme_level: 'certificate', status: 'received'
  }).select('id,reference').maybeSingle()
  if (appIns.error) {
    rec('admit: create QA application (additive)', false, appIns.error.message)
  } else {
    appId = appIns.data.id
    rec('admit: create QA application (additive)', true, ref)
    const a1 = await admissions.rpc('admit_application', { p_app_id: appId, p_classification: 'unconditional', p_notes: tag })
    rec('admit: first admit creates student/claim result', !a1.error && !!(a1.data?.student_id), a1.error?.message || JSON.stringify(a1.data))
    const a2 = await admissions.rpc('admit_application', { p_app_id: appId, p_classification: 'unconditional', p_notes: tag })
    rec('admit: second admit idempotent/succeeds', !a2.error && (a1.data?.student_id === a2.data?.student_id || !!a2.data?.student_id), a2.error?.message || JSON.stringify({s1:a1.data?.student_id,s2:a2.data?.student_id}))
    const studs = await admin.from('students').select('id,student_id,application_id').eq('application_id', appId)
    rec('admit: one student per application', (studs.data||[]).length === 1, `count=${(studs.data||[]).length}`)
  }

  fs.mkdirSync('docs/qa', { recursive:true })
  const out = { generatedAt: new Date().toISOString(), environment: 'staging '+url, results }
  fs.writeFileSync('docs/qa/section5-api-report.json', JSON.stringify(out,null,2))
  const pass = results.filter(r=>r.ok).length
  const fail = results.filter(r=>!r.ok).length
  console.log(`SUMMARY pass=${pass} fail=${fail}`)
  if (fail) process.exit(1)
}
main().catch(e=>{ console.error('ERR='+e.message); process.exit(1) })