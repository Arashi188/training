import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'

export function createAdminClient() {
  const url = Deno.env.get('SUPABASE_URL') || Deno.env.get('STAGING_SUPABASE_URL') || ''
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('STAGING_SUPABASE_SERVICE_ROLE_KEY') || ''
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for edge function')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export function createUserClient(authHeader: string) {
  const url = Deno.env.get('SUPABASE_URL') || Deno.env.get('STAGING_SUPABASE_URL') || ''
  const anon = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('STAGING_SUPABASE_ANON_KEY') || ''
  if (!url || !anon) throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY for edge function')
  return createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
