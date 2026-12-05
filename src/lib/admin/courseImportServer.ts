import { supabase } from '../supabase/client'
import type { CourseImportInput } from './courseImport'

export type StructuredImportPayload = {
  title?: string
  description?: string
  outcomes?: string[]
  modules?: { title: string; lessons: { title: string; paragraphs: string[]; takeaways?: string[] }[] }[]
}

export async function tryServerStructureImport(input: CourseImportInput): Promise<StructuredImportPayload | null> {
  try {
    if (!supabase) return null
    const { data, error } = await supabase.functions.invoke('structure-course-import', {
      body: {
        title: input.title || null,
        text: input.text.slice(0, 60000),
        tradition: input.tradition,
        studyPathway: input.studyPathway || null,
        credentialType: input.credentialType,
        level: input.level || 'Beginner',
      },
    })
    if (error || !data || typeof data !== 'object') return null
    return data as StructuredImportPayload
  } catch {
    return null
  }
}
