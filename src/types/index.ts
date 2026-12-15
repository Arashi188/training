export type Category =
  | 'Programming'
  | 'Business'
  | 'Design'
  | 'Productivity'
  | 'Biblical Studies'
  | 'Pastoral Studies'
  | 'Comparative Studies'
  | 'Theological Studies'
  | 'Christian Education'
  | 'Mission Studies'
  | 'Religious Studies'
  | 'Church History'
  | 'Islamic Education'
  | 'African/Yoruba Traditional Education'
  | 'Christianity'
  | 'Islam'
  | 'Judaism'
  | 'Hinduism'
  | 'Buddhism'
  | 'Sikhism'
  | 'African Traditional Religions'
  | 'Indigenous Traditions'
  | 'Comparative Interfaith Ethics'

export type Level = 'Beginner' | 'Intermediate' | 'Advanced'
export type CredentialType = 'certificate' | 'diploma' | 'bachelors_track' | 'masters_track' | 'phd_track'

export const CREDENTIAL_TYPE_LABELS: Record<CredentialType, string> = {
  certificate: 'Certificate',
  diploma: 'Diploma',
  bachelors_track: "Bachelor's Track",
  masters_track: "Master's Track",
  phd_track: 'PhD Track',
}

export const CREDENTIAL_TYPE_DESCRIPTIONS: Record<CredentialType, string> = {
  certificate: 'Self-paced interfaith study certificate track.',
  diploma: 'Self-paced interfaith study diploma track.',
  bachelors_track: "Self-paced interfaith study bachelor's-level track (not a formal accredited university degree).",
  masters_track: "Self-paced interfaith study master's-level track (not a formal accredited university degree).",
  phd_track: 'Self-paced interfaith study PhD-level track (not a formal accredited university degree).',
}

export function normalizeCredentialType(value: unknown): CredentialType {
  return value === 'diploma' || value === 'bachelors_track' || value === 'masters_track' || value === 'phd_track'
    ? value
    : 'certificate'
}

export function credentialTypeLabel(value: unknown): string {
  return CREDENTIAL_TYPE_LABELS[normalizeCredentialType(value)]
}

export type QuizOption = { id: string; text: string }
export type Quiz = {
  id: string
  type: 'single' | 'multi' | 'truefalse'
  question: string
  options: QuizOption[]
  correctIds: string[]
  explanation: string
}

export type Block =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; style: 'bullet' | 'numbered'; items: string[] }
  | { type: 'takeaway'; text: string }
  | { type: 'note'; variant: 'info' | 'warning' | 'tip'; title?: string; text: string }
  | { type: 'code'; language: string; filename?: string; code: string }
  | { type: 'quiz'; quiz: Quiz }
  | {
      type: 'diagram'
      caption: string
      alt: string
      /** Built-in structured-data template; when present, no upload is needed. */
      template?: 'timeline' | 'comparison' | 'concept-map' | 'cycle'
      /** Structured items used by templates: {label, text?}. */
      items?: { label: string; text?: string }[]
      /** Uploaded image URL (png/jpg/webp/svg) when template is not used. */
      imageUrl?: string
    }
  | { type: 'divider' }

export type Lesson = { id: string; title: string; isPreview: boolean; blocks: Block[] }
export type Chapter = { id: string; title: string; lessons: Lesson[] }
export type Course = {
  id: string
  slug: string
  title: string
  subtitle: string
  description: string
  category: Category
  level: Level
  /** Legacy NGN price. Kept in sync for NGN paid courses; new pricing fields are authoritative. */
  priceNGN: number
  /** Authoritative pricing: undefined ⇒ Free (matches DB default is_paid=false). */
  isPaid?: boolean
  priceAmount?: number
  currency?: 'NGN' | 'USD'
  instructor: string
  publisher?: string
  scholarBio?: string
  tags: string[]
  outcomes: string[]  /** Learning objectives shown in the syllabus drawer. */
  objectives?: string[]
  /** Prerequisites shown in the syllabus drawer. */
  prerequisites?: string[]
  /** Estimated study time in hours. */
  estimatedHours?: number
  /** When true, the reader shows the certificate link (certificate itself is Phase 8B). */
  certificateEnabled?: boolean
  certificatePassMark?: number
  /** Short-course credential type. Defaults to certificate. */
  credentialType?: CredentialType
  chapters: Chapter[]
  createdAt: string
  popularity: number
  /** Admin CMS publish flag — set false to hide from the public catalogue. Absent = published. */
  isPublished?: boolean
  /** Per-course read-aloud toggle. Absent/true = voice enabled. */
  voice_enabled?: boolean
}

export type CartItem = { courseId: string }
export type Order = {
  id: string
  date: string
  items: { courseId: string; title: string; priceNGN: number }[]
  subtotal: number
  discount: number
  total: number
  couponCode?: string
  customer: { name: string; email: string }
  method: 'Card' | 'Bank transfer' | 'USSD'
}

export type Progress = Record<string, { completedLessonIds: string[]; lastLessonId?: string; scroll: Record<string, number> }>
export type QuizAnswers = Record<string, { selectedIds: string[]; checked: boolean; correct?: boolean }>
export type DayActivity = Record<string, { lessonsCompleted: number; studySeconds: number }>
export type Preferences = { textSize: 's' | 'm' | 'l'; focusMode: boolean }
