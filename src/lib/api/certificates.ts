import { supabase } from '../supabase/client'

export type Eligibility = {
  eligible: boolean
  enabled?: boolean
  completedChapters?: number
  totalChapters?: number
  completedLessons?: number
  totalLessons?: number
  score?: number
  passMark?: number
  missingChapters?: { id: string; title: string }[]
  scoreNeeded?: number
  courseTitle?: string
}

export type CertificateRow = {
  id: string
  credential_code: string
  user_id: string
  course_id: string
  course_title_snapshot: string
  learner_name_snapshot: string
  score: number
  pass_mark_snapshot: number
  completed_at: string
  issued_at: string
  status: 'valid' | 'revoked'
  revoked_at: string | null
  revoked_reason: string | null
  show_score: boolean
}

export type VerifyResult = {
  status: 'valid' | 'revoked' | 'not_found'
  valid: boolean
}

export type LegacyVerifyResult = {
  status: 'valid' | 'revoked' | 'not_found'
  valid: boolean
  name: string
  courseTitle: string
  completedAt: string | null
  issuedAt: string | null
  score: number | null
}

async function resolveCourseDbId(courseKey: string): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.from('courses').select('id').or(`external_id.eq.${courseKey},slug.eq.${courseKey}`).limit(1).maybeSingle()
  return data?.id ?? null
}

export async function checkEligibility(courseKey: string): Promise<Eligibility> {
  if (!supabase) return { eligible: false, enabled: false }
  const id = await resolveCourseDbId(courseKey)
  if (!id) return { eligible: false, enabled: false }
  const { data, error } = await supabase.rpc('check_certificate_eligibility', { p_course_id: id })
  if (error) throw error
  return (data as Eligibility) || { eligible: false }
}

export async function issueCertificate(courseKey: string): Promise<{ ok: boolean; code?: string; error?: string; details?: Eligibility }> {
  if (!supabase) return { ok: false, error: 'Not configured' }
  const id = await resolveCourseDbId(courseKey)
  if (!id) return { ok: false, error: 'Course not found' }
  const { data, error } = await supabase.rpc('issue_certificate', { p_course_id: id })
  if (error) throw error
  return (data as any) || { ok: false }
}

export async function verifyCertificateStatus(code: string): Promise<VerifyResult> {
  if (!supabase) return { status: 'not_found', valid: false }
  const { data, error } = await supabase.rpc('verify_certificate_status', { p_code: code })
  if (error) throw error
  const row = (data || {}) as { is_active?: boolean; issued_at?: string | null }
  if (row.is_active) return { status: 'valid', valid: true }
  if (row.issued_at) return { status: 'revoked', valid: false }
  return { status: 'not_found', valid: false }
}

/** Legacy PII-bearing verifier. Do not use on public routes. */
export async function verifyCertificate(code: string): Promise<LegacyVerifyResult> {
  if (!supabase) return { status: 'not_found', valid: false, name: '', courseTitle: '', completedAt: null, issuedAt: null, score: null }
  const { data, error } = await supabase.rpc('verify_certificate', { p_code: code })
  if (error) throw error
  return (data as LegacyVerifyResult) || { status: 'not_found', valid: false, name: '', courseTitle: '', completedAt: null, issuedAt: null, score: null }
}

export async function listMyCertificates(): Promise<CertificateRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('certificates').select('*').order('issued_at', { ascending: false })
  if (error) throw error
  return (data || []) as CertificateRow[]
}

export async function listAllCertificates(): Promise<CertificateRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('certificates').select('*').order('issued_at', { ascending: false }).limit(500)
  if (error) throw error
  return (data || []) as CertificateRow[]
}

export async function revokeCertificate(id: string, reason: string) {
  if (!supabase) throw new Error('Not configured')
  const { data, error } = await supabase.rpc('revoke_certificate', { p_id: id, p_reason: reason })
  if (error) throw error
  return data as any
}

export async function reissueCertificate(id: string, correctedName: string, reason: string) {
  if (!supabase) throw new Error('Not configured')
  const { data, error } = await supabase.rpc('reissue_certificate_with_reason', {
    p_id: id,
    p_corrected_name: correctedName,
    p_reason: reason,
  })
  if (error) throw error
  return data as any
}

export async function setScoreVisibility(id: string, show: boolean) {
  if (!supabase) throw new Error('Not configured')
  const { error } = await supabase.rpc('set_certificate_score_visibility', { p_id: id, p_show: show })
  if (error) throw error
}

export async function getCertificateByCode(code: string): Promise<CertificateRow | null> {
  if (!supabase) return null
  const { data } = await supabase.from('certificates').select('*').eq('credential_code', code.trim().toUpperCase()).maybeSingle()
  return (data as CertificateRow) || null
}

export async function adminKpis(period: string): Promise<any> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('admin_kpis', { p_period: period })
  if (error) throw error
  return data
}

export async function adminLedger(status: string, type: string, days: number): Promise<any[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('admin_ledger', { p_status: status, p_type: type, p_days: days })
  if (error) throw error
  return (data || []) as any[]
}

export async function learnerInspector(userId: string): Promise<any> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('admin_learner_inspector', { p_user_id: userId })
  if (error) throw error
  return data
}
