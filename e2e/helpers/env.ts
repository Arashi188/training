export type E2ERole =
  | 'student_linked'
  | 'student_unlinked'
  | 'lecturer'
  | 'registrar'
  | 'admissions'
  | 'finance'
  | 'content_editor'
  | 'super_admin'

export function requireEnv(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`Missing required env var ${name}. Set it in .env.e2e (gitignored).`)
  return v
}

export function creds(role: E2ERole): { email: string; password: string } {
  const map: Record<E2ERole, [string, string]> = {
    student_linked: ['E2E_STUDENT_LINKED_EMAIL', 'E2E_STUDENT_LINKED_PASSWORD'],
    student_unlinked: ['E2E_STUDENT_UNLINKED_EMAIL', 'E2E_STUDENT_UNLINKED_PASSWORD'],
    lecturer: ['E2E_LECTURER_EMAIL', 'E2E_LECTURER_PASSWORD'],
    registrar: ['E2E_REGISTRAR_EMAIL', 'E2E_REGISTRAR_PASSWORD'],
    admissions: ['E2E_ADMISSIONS_EMAIL', 'E2E_ADMISSIONS_PASSWORD'],
    finance: ['E2E_FINANCE_EMAIL', 'E2E_FINANCE_PASSWORD'],
    content_editor: ['E2E_CONTENT_EDITOR_EMAIL', 'E2E_CONTENT_EDITOR_PASSWORD'],
    super_admin: ['E2E_SUPER_ADMIN_EMAIL', 'E2E_SUPER_ADMIN_PASSWORD'],
  }
  const [e, p] = map[role]
  return { email: requireEnv(e), password: requireEnv(p) }
}

export function datedName(slug: string) {
  const d = new Date().toISOString().replace(/[:.]/g, '-')
  return `${slug}-${d}`
}
