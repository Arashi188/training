// Role + module permission map for the admin dashboard.
// Mirrors RLS in supabase/migrations/002_admin_dashboard.sql — the UI hides
// what the database already refuses, but never relies on the UI alone.

export type StaffRole =
  | 'super_admin'
  | 'admissions'
  | 'registrar'
  | 'lecturer'
  | 'finance'
  | 'content_editor'

export type UserRole = StaffRole | 'student'

/** The 13 admin modules (routes live under /admin). */
export type AdminModuleId =
  | 'overview'
  | 'applications'
  | 'students'
  | 'academics'
  | 'grades'
  | 'attendance'
  | 'requests'
  | 'finance'
  | 'announcements'
  | 'courses'
  | 'inbox'
  | 'settings'
  | 'audit'

/** Which staff roles may see each module (overview = every staff role). */
export const MODULE_ROLES: Record<AdminModuleId, readonly StaffRole[]> = {
  overview: ['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor'],
  applications: ['super_admin', 'admissions'],
  students: ['super_admin', 'admissions', 'registrar'],
  academics: ['super_admin', 'registrar', 'lecturer'],
  grades: ['super_admin', 'registrar', 'lecturer'],
  attendance: ['super_admin', 'registrar', 'lecturer'],
  requests: ['super_admin', 'registrar', 'lecturer'],
  finance: ['super_admin', 'finance'],
  announcements: ['super_admin', 'content_editor', 'admissions', 'finance'],
  courses: ['super_admin', 'content_editor'],
  inbox: ['super_admin', 'content_editor', 'admissions'],
  settings: ['super_admin', 'content_editor'],
  audit: ['super_admin'],
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super admin',
  admissions: 'Admissions',
  registrar: 'Registrar',
  lecturer: 'Lecturer',
  finance: 'Finance',
  content_editor: 'Content editor',
}

/** Capability flags used by pages/actions that span several modules. */
export const CAPABILITIES = {
  canAssignRoles: ['super_admin'],
  canPublishGrades: ['super_admin', 'registrar'],
  canDecideRequests: ['super_admin', 'registrar'],
  canManageMoney: ['super_admin', 'finance'],
  canAdmit: ['super_admin', 'admissions'],
  canWriteContent: ['super_admin', 'content_editor'],
  canEditSettings: ['super_admin', 'content_editor'],
} satisfies Record<string, readonly StaffRole[]>

export type Capability = keyof typeof CAPABILITIES

const PATH_MODULES: Array<[string, AdminModuleId]> = [
  ['/admin/applications', 'applications'],
  ['/admin/students', 'students'],
  ['/admin/academics', 'academics'],
  ['/admin/grades', 'grades'],
  ['/admin/attendance', 'attendance'],
  ['/admin/requests', 'requests'],
  ['/admin/orders', 'finance'],
  ['/admin/finance', 'finance'],
  ['/admin/content', 'announcements'],
  ['/admin/announcements', 'announcements'],
  ['/admin/courses', 'courses'],
  ['/admin/inbox', 'inbox'],
  ['/admin/settings', 'settings'],
  ['/admin/audit', 'audit'],
]

/**
 * Map any auth role string to a canonical role. The local (no-Supabase)
 * backend reports the seeded admin as 'admin'; treat it as super_admin.
 * Unknown values fall back to 'student' (no admin access).
 */
export function normalizeRole(role: string | null | undefined): UserRole {
  if (role === 'admin') return 'super_admin'
  switch (role) {
    case 'super_admin':
    case 'admissions':
    case 'registrar':
    case 'lecturer':
    case 'finance':
    case 'content_editor':
    case 'student':
      return role
    default:
      return 'student'
  }
}

export function isStaff(role: string | null | undefined): role is StaffRole | 'admin' {
  const r = normalizeRole(role)
  return r !== 'student'
}

/** Which module a given /admin path belongs to (overview for the dashboard home). */
export function moduleForPath(pathname: string): AdminModuleId {
  const path = pathname.replace(/\/+$/, '') || '/admin'
  if (path === '/admin') return 'overview'
  for (const [prefix, id] of PATH_MODULES) {
    if (path === prefix || path.startsWith(prefix + '/')) return id
  }
  return 'overview'
}

/** True when the role may open the module (mirrors MODULE_ROLES). */
export function can(role: string | null | undefined, module: AdminModuleId): boolean {
  return MODULE_ROLES[module].includes(normalizeRole(role) as StaffRole)
}

/** True when the role holds a capability (mirrors RLS write policies). */
export function canDo(role: string | null | undefined, capability: Capability): boolean {
  // Indexing the union of capability tuples needs a widening cast for includes().
  const allowed = CAPABILITIES[capability] as readonly StaffRole[]
  // 'student' is never in an allowed list, so the cast is safe.
  return allowed.includes(normalizeRole(role) as StaffRole)
}

/** The modules visible to a role, in sidebar order. */
export function visibleModules(role: string | null | undefined): AdminModuleId[] {
  return (Object.keys(MODULE_ROLES) as AdminModuleId[]).filter((m) => can(role, m))
}
