// Admissions requirements and delivery rules
// Source: CCTSRC Prospectus 2025-2030, Part Two: Admissions (§2.1-2.5)

export type RequirementLevel = {
  level: string
  title: string
  requirements: string[]
  note?: string
}

export const entryRequirements: RequirementLevel[] = [
  {
    level: 'Certificate',
    title: 'Certificate programmes',
    requirements: [
      'Completed application form',
      'Secondary school certificate (WAEC/NECO) or equivalent',
      'Letter of recommendation (any responsible individual)',
      'Interview (in-person or virtual)',
      'Signed Interfaith Ethics Pledge',
    ],
  },
  {
    level: 'Diploma',
    title: 'Diploma programmes',
    requirements: [
      'Completed application form',
      'Secondary school certificate (WAEC/NECO) with minimum 5 credits including English',
      'Letter of recommendation',
      'Interview',
      'Signed Interfaith Ethics Pledge',
    ],
  },
  {
    level: 'Bachelor',
    title: 'Bachelor programmes',
    requirements: [
      'Completed application form',
      'WAEC/NECO with 5 credits including English and Mathematics',
      'Letter of recommendation (religious leader, teacher, or employer preferred)',
      'Personal statement (500 words on motivation for interfaith study)',
      'Interview',
      'Signed Interfaith Ethics Pledge',
    ],
  },
  {
    level: 'Master',
    title: 'Master programmes',
    requirements: [
      "Completed application form",
      "Recognized bachelor's degree (minimum 3rd class or equivalent)",
      'Official transcript from previous institution(s)',
      'Two letters of recommendation (academic or professional)',
      'Personal statement (1,000 words)',
      'Research proposal (for thesis track)',
      'Interview',
      'Signed Interfaith Ethics Pledge',
    ],
  },
  {
    level: 'PhD',
    title: 'PhD programmes',
    requirements: [
      'Completed application form',
      "Recognized master's degree in relevant field",
      "Official transcripts (bachelor's and master's)",
      'Three letters of recommendation (academic)',
      'Research proposal (3,000 words)',
      'Writing sample (published paper or thesis chapter)',
      'Interview (may include examination)',
      'Signed Interfaith Ethics Pledge',
    ],
  },
]

export const admissionIntro =
  'CCTSRC admits students of any religion or none. No doctrinal or religious test is required for admission to any program. CCTSRC admits both male and female students to all programs without discrimination.'

export const admissionClassifications = [
  { classification: 'Unconditional Admission', description: 'All requirements fully met.', conditions: 'Full registration permitted.' },
  { classification: 'Provisional Admission', description: 'Minor missing requirement (e.g., one transcript, recommendation letter pending).', conditions: 'Must satisfy within first semester. Limited course load (max 9 credits).' },
  { classification: 'Conditional Admission', description: 'Academic deficiency (e.g., low GPA, missing prerequisite knowledge).', conditions: 'Must complete remedial courses or maintain minimum GPA (2.5) for first year.' },
  { classification: 'Denial of Admission', description: 'Requirements not met.', conditions: 'May reapply after one year. No refund of application fee.' },
]

export const applicationValidity = 'Application validity: one year from date of submission.'

export const transferCredits = {
  eligibility: [
    'Transfer credits accepted from recognized institutions only.',
    'Grade of "C" or higher (or equivalent) required.',
    'Course content must align with CCTSRC curriculum (evaluated by Academic Dean).',
  ],
  limits: [
    { programme: 'Certificate programs', limit: 'No transfers accepted' },
    { programme: 'Diploma programs', limit: 'Maximum 30% of total credits' },
    { programme: "Bachelor's programs", limit: 'Maximum 45% of total credits' },
    { programme: "Master's programs", limit: 'Maximum 30% of total credits' },
    { programme: 'PhD programs', limit: 'Maximum 15% of total credits (coursework portion only)' },
  ],
  procedure: [
    'Student submits official transcript, course syllabus, and transfer request form to Registrar.',
    'Academic Dean evaluates within 30 days.',
    'Student notified in writing.',
    'Transfer credits recorded on transcript but not calculated in GPA.',
  ],
}

export const deliveryMix = [
  { programme: 'Certificate', residential: '100% or 100% (choose one track)', distance: '', intensives: '0' },
  { programme: 'Diploma', residential: '70%', distance: '30%', intensives: '1 per year' },
  { programme: 'Bachelor', residential: '60%', distance: '40%', intensives: '1 per year' },
  { programme: 'Master', residential: '50%', distance: '50%', intensives: '1 per year' },
  { programme: 'PhD', residential: '40%', distance: '60%', intensives: '2 per year (minimum)' },
]

export const deliveryNotes = {
  residential: [
    'Live within 90 minutes (driving) of Ado-Ekiti campus.',
    'Expected to attend all classes in-person.',
    'Access to physical library, computer lab, and study spaces.',
  ],
  distance: [
    'Live more than 90 minutes from campus OR have work/family circumstances that prevent regular travel.',
    'May attend classes via Zoom (synchronous).',
    'Required to attend at least one Campus/Online intensive per academic year (typically 3–5 days).',
  ],
  intensives: [
    'Scheduled during breaks (January, June, August).',
    'Include lectures, exams, community worship/dialogue sessions, and networking.',
    'Travel and accommodation arranged by student (assistance available for international students).',
  ],
}

export const programmeOverview = {
  certificates: [
    'Certificate in Interfaith Studies',
    'Certificate in Chaplaincy Basics',
    'Certificate in Religious Education',
  ],
  diplomas: [
    'Advanced Diploma in Theology & Religious Studies',
    'Diploma in Chaplaincy',
    'Diploma in Adult Religious Education',
  ],
  note: 'The prospectus §2.5 overview additionally lists a "Certificate in Theology" that does not appear in the detailed curriculum (Part Six); the three certificates above are the ones with published curricula.',
}

export const lmsPolicy = {
  name: 'Eskooly',
  functions: [
    'Access to course materials (syllabi, readings, recorded lectures)',
    'Submission of assignments',
    'Online quizzes and exams',
    'Grade viewing',
    'Unofficial transcript access',
    'Messaging with instructors and peers',
    'Library database links',
  ],
  checkIn: 'Students must check Eskooly at minimum every 48 hours during active enrollment.',
}

export const studentEmailPolicy =
  'Each student receives an official CCTSRC email address on admission. All official correspondence with CCTSRC (faculty, staff, administration) must use this address. Emails from personal addresses (Gmail, Yahoo, etc.) may not be recognized as official.'

export const libraryInfo = {
  physical: [
    'Located on Ado-Ekiti campus',
    'Holdings: 100+ volumes (growing)',
    'Sections: Christianity, Islam, ATR, Comparative Religion, Chaplaincy, Philosophy, Social Sciences',
    'Reading room: 50 seats',
    'Hours: Monday–Friday 9am–6pm, Saturday 10am–2pm',
  ],
  electronic: [
    'EBSCO eBook Religion Collection (9,300+ volumes)',
    'ATLA Religion Database (select access)',
    'Digital Theological Library (in development)',
    'Open access journals (DOAJ, JSTOR Open Content)',
  ],
  loan: [
    'Loan period: 2 weeks for general collection, 1 week for reserve items.',
    'Late fee: ₦200 per day per item. Maximum fines: ₦10,000 per item.',
    'Lost/damaged item: replacement cost + ₦5,000 processing fee.',
    'Interlibrary loan available for research students (PhD and master\'s thesis writers) upon request with 2–4 week lead time.',
  ],
}
