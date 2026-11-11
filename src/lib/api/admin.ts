import { supabase } from '../supabase/client'

// Placeholder admin repositories. Full CRUD/search/pagination for all modules to be implemented.
// All operations rely on RLS (is_admin) and should be called only from admin UI.

export async function fetchDashboardCounts() {
  if (!supabase) return null
  const [apps, students, courses, messages] = await Promise.all([
    supabase.from('applications').select('id', { count: 'exact', head: true }).eq('status', 'received'),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    supabase.from('courses').select('id', { count: 'exact', head: true }).eq('is_published', true),
    supabase.from('messages').select('id', { count: 'exact', head: true }).eq('status', 'new'),
  ])
  return {
    newApplications: apps.count ?? 0,
    students: students.count ?? 0,
    publishedCourses: courses.count ?? 0,
    unreadMessages: messages.count ?? 0,
  }
}

export async function fetchAuditLog(limit = 50) {
  if (!supabase) return []
  const { data, error } = await supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(limit)
  if (error) throw error
  return data ?? []
}

export async function listApplications() {
  if (!supabase) return []
  const { data, error } = await supabase.from('applications').select('*').order('submitted_at', { ascending: false })
  if (error) throw error
  return data ?? []
}
