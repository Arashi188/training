import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file: string) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim(); if (!t || t.startsWith('#')) continue
    const i = t.indexOf('='); if (i === -1) continue
    const k = t.slice(0, i).trim(); let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    process.env[k] = v
  }
}
loadEnv('.env.agent'); loadEnv('.env.e2e')
if (!process.env.STAGING_SUPABASE_REF || (process.env.PROD_SUPABASE_REF && process.env.PROD_SUPABASE_REF === process.env.STAGING_SUPABASE_REF)) { console.error('refuses prod'); process.exit(3) }
const url = process.env.STAGING_SUPABASE_URL!, anon = process.env.STAGING_SUPABASE_ANON_KEY!, password = process.env.E2E_CERT_PASSWORD!
const admin = createClient(url, process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const anonClient = createClient(url, anon, { auth: { persistSession: false } })
const { data: course } = await admin.from('courses').select('id,slug').eq('slug', 'introduction-to-chaplaincy').maybeSingle()
if (!course) { console.error('QA course missing'); process.exit(4) }

// Reset only the qa- certificate rows created by this QA flow (never H6 records).
const qaEmails = [process.env.E2E_CERT_PASSING_EMAIL!, process.env.E2E_CERT_BELOW_EMAIL!, process.env.E2E_CERT_INCOMPLETE_EMAIL!]
const { data: qaProfiles } = await admin.from('profiles').select('id').in('email', qaEmails)
await admin.from('certificates').delete().in('user_id', (qaProfiles || []).map(p => p.id)).eq('course_id', course.id)

const checks: string[] = []
const ok = (name: string, cond: boolean, extra = '') => { checks.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`); if (!cond) process.exitCode = 1 }
const signIn = async (email: string, pw: string) => {
  const c = createClient(url, anon, { auth: { persistSession: false } })
  const { error } = await c.auth.signInWithPassword({ email, password: pw })
  if (error) throw error
  return c
}

const passing = await signIn(process.env.E2E_CERT_PASSING_EMAIL!, password)
const below = await signIn(process.env.E2E_CERT_BELOW_EMAIL!, password)
const incomplete = await signIn(process.env.E2E_CERT_INCOMPLETE_EMAIL!, password)
const registrar = await signIn(process.env.E2E_REGISTRAR_EMAIL!, process.env.E2E_REGISTRAR_PASSWORD!)
const finance = await signIn(process.env.E2E_FINANCE_EMAIL!, process.env.E2E_FINANCE_PASSWORD!)
const content = await signIn(process.env.E2E_CONTENT_EDITOR_EMAIL!, process.env.E2E_CONTENT_EDITOR_PASSWORD!)

const passRpc = await passing.rpc('check_certificate_eligibility', { p_course_id: course.id })
if (passRpc.error) console.log('RPC_ERROR check_certificate_eligibility:', passRpc.error.message)
const ePass: any = passRpc.data
const eBelow: any = (await below.rpc('check_certificate_eligibility', { p_course_id: course.id })).data
const eIncomplete: any = (await incomplete.rpc('check_certificate_eligibility', { p_course_id: course.id })).data
ok('passing learner eligible', !!ePass?.eligible, `score=${ePass?.score} pass=${ePass?.passMark}`)
ok('below pass mark not eligible', !eBelow?.eligible, `score=${eBelow?.score}`)
ok('incomplete not eligible', !eIncomplete?.eligible, `chapters=${eIncomplete?.completedChapters}/${eIncomplete?.totalChapters}`)

const issueRpc = await passing.rpc('issue_certificate', { p_course_id: course.id })
if (issueRpc.error) console.log('RPC_ERROR issue_certificate:', issueRpc.error.message)
const issued: any = issueRpc.data
ok('issue succeeds', !!issued?.ok, issued?.code || issued?.error || '')
const againRpc = await passing.rpc('issue_certificate', { p_course_id: course.id })
const again: any = againRpc.data
if (againRpc.error) console.log('RPC_ERROR issue again:', againRpc.error.message)
ok('issue is idempotent', again?.idempotent === true && again?.code === issued?.code, `${again?.idempotent}/${again?.code}`)
const noAccess: any = (await content.rpc('issue_certificate', { p_course_id: course.id })).data
ok('learner without access cannot issue', noAccess?.ok === false)

const otherRead = await below.from('certificates').select('id').eq('credential_code', issued.code)
ok('other learner cannot read certificate', (otherRead.data || []).length === 0)

const verifyRpc = await anonClient.rpc('verify_certificate', { p_code: issued.code })
if (verifyRpc.error) console.log('RPC_ERROR verify:', verifyRpc.error.message)
const verified: any = verifyRpc.data
ok('anon verify valid', verified?.status === 'valid' && verified.name && verified.courseTitle, verified?.status || '')
ok('anon verify has no email or ids', !('user_id' in verified) && !('id' in verified) && !('email' in verified))
const notFound: any = (await anonClient.rpc('verify_certificate', { p_code: 'CCT-AAAA-AAAA-AAAA' })).data
ok('generic not found', notFound?.status === 'not_found' && !notFound.name)

const { data: certRow } = await admin.from('certificates').select('id').eq('credential_code', issued.code).maybeSingle()
const revokeRpc = await registrar.rpc('revoke_certificate', { p_id: certRow?.id, p_reason: 'qa- staging verification' })
if (revokeRpc.error) console.log('RPC_ERROR revoke:', revokeRpc.error.message)
const revoked: any = revokeRpc.data
ok('registrar revokes', revoked?.ok === true, revokeRpc.error?.message || '')
const afterRevoke: any = (await anonClient.rpc('verify_certificate', { p_code: issued.code })).data
ok('revoked shows revoked', afterRevoke?.status === 'revoked', afterRevoke?.status || '')

const ledgerRpc = await finance.rpc('admin_ledger', { p_status: 'all', p_type: 'all', p_days: 30 })
if (ledgerRpc.error) console.log('RPC_ERROR ledger:', ledgerRpc.error.message)
const ledgerFinance: any = ledgerRpc.data
ok('finance reads ledger', Array.isArray(ledgerFinance), ledgerRpc.error?.message || '')
const deniedLedger = await content.rpc('admin_ledger', { p_status: 'all', p_type: 'all', p_days: 30 })
const ledgerDenied = !!deniedLedger.error || (deniedLedger.data == null)
ok('non-finance ledger denied', ledgerDenied, deniedLedger.error?.message || '')

const inspectorRpc = await registrar.rpc('admin_learner_inspector', { p_user_id: (await passing.auth.getUser()).data.user!.id })
if (inspectorRpc.error) console.log('RPC_ERROR inspector:', inspectorRpc.error.message)
const inspector: any = inspectorRpc.data
ok('registrar inspector works', !!inspector?.profile, inspectorRpc.error?.message || '')
const deniedInspector = await finance.rpc('admin_learner_inspector', { p_user_id: (await passing.auth.getUser()).data.user!.id })
const inspectorDenied = !!deniedInspector.error || (deniedInspector.data == null)
ok('non-registrar inspector denied', inspectorDenied, deniedInspector.error?.message || '')
ok('unshared notes never expose text', (inspector?.notes || []).every((n: any) => n.shared || n.body == null))

const kpiRpc = await finance.rpc('admin_kpis', { p_period: '30' })
if (kpiRpc.error) console.log('RPC_ERROR kpis:', kpiRpc.error.message)
const kpis: any = kpiRpc.data
ok('finance sees money KPIs', kpis?.canSeeMoney === true, kpiRpc.error?.message || '')
const kpisContent: any = (await content.rpc('admin_kpis', { p_period: '30' })).data
ok('non-finance money hidden', kpisContent?.canSeeMoney === false)

console.log(checks.join('\n'))
console.log(`CERT_API_CHECKS=${checks.length}`)
