// Hand-written DB types (do not depend on Supabase CLI). Keep in sync with supabase/setup.sql.
// Roles are defined once in src/lib/auth/roles.ts (the map RLS enforces);
// the database's user_role set is the same six staff roles + 'student'.
import type { UserRole } from '../lib/auth/roles'
export type { UserRole }
export type ProgrammeLevel = 'certificate' | 'diploma' | 'bachelor' | 'master' | 'phd' | 'professional'
export type GradeStatus = 'draft' | 'published'
export type ApplicationStatus = 'received' | 'under_review' | 'documents_needed' | 'admitted' | 'not_admitted'
export type MessageType = 'contact' | 'partner' | 'newsletter'
export type AccessSource = 'free_enroll' | 'purchase' | 'admin_grant'

export type Profile = {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  role: UserRole
  student_id: string | null
  programme_id: string | null
  level: string | null
  avatar_color: string | null
  preferences: Record<string, any>
  created_at: string
  updated_at: string
}

export type Application = {
  id: string
  reference: string
  status: ApplicationStatus
  programme_level: string | null
  specialization: string | null
  mode: string | null
  name: string | null
  email: string | null
  phone: string | null
  location: string | null
  faith_tradition: string | null
  education: any
  background: string | null
  document_paths: string[]
  notice_acknowledged_at: string | null
  admin_notes: string | null
  submitted_at: string
}

export type CourseAccess = { id: string; user_id: string; course_id: string; source: AccessSource; granted_by?: string | null; reason?: string | null }
export type OrderRow = { id: string; user_id: string | null; reference: string | null; subtotal: number; discount: number; total: number; coupon_code: string | null; payment_status: 'demo'|'paid'|'refunded'; created_at: string }
export type AuditLog = { id: number; actor: string | null; action: string; entity: string; entity_id: string | null; before: any; after: any; at: string }
