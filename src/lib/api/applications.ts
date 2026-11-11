import { z } from 'zod'
import { supabase } from '../supabase/client'

export const applicationSchema = z.object({
  programmeLevel: z.string().min(1),
  specialization: z.string().optional().default(''),
  mode: z.string().min(1),
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional().default(''),
  location: z.string().optional().default(''),
  faith: z.string().optional().default(''),
  education: z.any().optional(),
  background: z.string().optional().default(''),
  docs: z.array(z.string()).optional().default([]),
  acknowledged: z.literal(true),
})

export async function submitApplication(payload: z.infer<typeof applicationSchema>) {
  if (!supabase) throw new Error('Service is not configured')
  const parsed = applicationSchema.parse(payload)
  const { data, error } = await supabase.rpc('submit_application', { payload: parsed })
  if (error) throw error
  return data as { reference: string; status: string }
}

export async function lookupApplicationStatus(reference: string, email: string) {
  if (!supabase) throw new Error('Service is not configured')
  const { data, error } = await supabase.rpc('application_status', { ref_input: reference, email_input: email })
  if (error) throw error
  return data as { found: boolean; reference?: string; status?: string; programme_level?: string; specialization?: string; submitted_at?: string }
}
