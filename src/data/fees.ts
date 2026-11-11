// Fee schedule, payment terms, refunds and scholarships
// Source: CCTSRC Prospectus 2025-2030, §3.5 Financial Information (2025-2029 Academic Year)

export type FeeRow = { label: string; values: [string, string, string, string, string]; note?: string }

export const feeColumns = ['Certificate', 'Diploma', 'Bachelor', 'Master', 'PhD'] as const

export const tuitionFees: FeeRow[] = [
  { label: 'Registration fee (non-refundable)', values: ['₦5,000', '₦5,000', '₦10,000', '₦10,000', '₦20,000'] },
  { label: 'Tuition (per semester)', values: ['Free', 'Free', 'Free', 'Free', 'Free'], note: 'Fully subsidised — see explanation below.' },
  { label: 'Handout per semester (campus)', values: ['₦5,000', '₦5,000', '₦7,000', '₦7,000', '₦10,000'] },
  { label: 'Library fee (per semester, campus)', values: ['₦1,000', '₦1,000', '₦2,000', '₦2,000', '₦3,000'] },
  { label: 'Portal fee (per semester)', values: ['₦5,000', '₦5,000', '₦5,000', '₦5,000', '₦5,000'] },
  { label: 'ID card', values: ['₦5,000', '₦5,000', '₦5,000', '₦5,000', '₦5,000'] },
  { label: 'Graduation fee', values: ['₦20,000', '₦20,000', '₦30,000', '₦40,000', '₦50,000'] },
  { label: 'Graduation gown (campus)', values: ['₦5,000', '₦5,000', '₦5,000', '₦15,000', '₦70,000'] },
]

export const additionalFees: FeeRow[] = [
  { label: 'Matriculation (with vest extra)', values: ['₦15,000', '₦15,000', '₦15,000', '₦15,000', '₦25,000'] },
  { label: 'Course materials (online)', values: ['₦10,000', '₦10,000', '₦10,000', '₦15,000', '₦20,000'] },
  { label: 'Centre maintenance (per semester, campus only)', values: ['₦5,000', '₦5,000', '₦5,000', '₦10,000', '₦10,000'] },
  { label: 'Thesis/project supervision', values: ['—', '₦10,000', '₦15,000', '₦20,000', '₦30,000'] },
  { label: 'Internship/practicum', values: ['—', '—', '₦10,000', '₦15,000', '₦25,000'] },
  { label: 'Orientation to ministry', values: ['₦5,000', '₦5,000', '—', '—', '—'] },
  { label: 'Exam fee (per semester, campus only)', values: ['₦1,000', '₦1,000', '₦1,500', '₦2,000', '₦3,000'] },
  { label: 'Professional certificates', values: ['₦10,000', '₦10,000', '₦10,000', '₦10,000', '₦10,000'] },
  { label: 'License (chaplain/ordination)', values: ['₦20,000', '₦20,000', '₦20,000', '₦40,000', '₦60,000'] },
  { label: 'Affiliate certificate (optional)', values: ['$50', '$80', '$100', '$120', '$200'] },
]

export const tuitionExplanation =
  "CCTSRC's tuition is fully subsidised through donations, grants, and institutional support. Students pay only maintenance and service fees as listed above. This subsidised model ensures that cost does not prevent qualified students from accessing interfaith theological education."

export const paymentSchedule = [
  'Maintenance fees are due by the end of the first semester of each program.',
  'Semester fees (registration, library, technology) are due at registration.',
  'Payment plans available upon request (3–4 monthly installments, interest-free).',
  'Students with unpaid fees from previous semesters may not register for new courses. Diplomas and transcripts are withheld until all balances are cleared.',
]

export const refundPolicy = [
  { situation: 'Withdrawal before semester start', refund: '100% of semester fees (excluding application)' },
  { situation: 'Withdrawal within first 7 days', refund: '50% of semester fees' },
  { situation: 'Withdrawal after 7 days', refund: 'No refund' },
]

export type Scholarship = { name: string; criteria: string; award: string }

export const scholarships: Scholarship[] = [
  { name: 'Interfaith Leadership Scholarship', criteria: 'Demonstrated commitment to interfaith work', award: '50% of maintenance fees' },
  { name: 'Ekiti State Resident Scholarship', criteria: 'Resident of Ekiti State', award: '25% of maintenance fees' },
  { name: 'Women in Religious Leadership', criteria: 'Female student in any program', award: '50% of maintenance fees' },
  { name: 'Chaplaincy Service Scholarship', criteria: 'Currently serving as chaplain', award: '75% of maintenance fees' },
  { name: 'Merit Scholarship', criteria: 'CGPA 3.5+ after first year (subsequent years)', award: '100% of maintenance fees' },
]

export const scholarshipTerms =
  'Scholarships are competitive and require separate application. Deadline: 60 days before semester start.'

export const auditFees = [
  { group: 'Standard', fee: '₦30,000 per course' },
  { group: 'Retired individuals aged 60+', fee: '₦15,000 per course (50% reduction)' },
]
