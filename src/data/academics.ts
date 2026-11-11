// Academic policies and rules
// Source: CCTSRC Prospectus 2025-2030, Part Three: Academic Information (§3.1-3.17)

export const gradingScale = [
  { letter: 'A', percent: '80 – 100%', points: '4.0', meaning: 'Excellent – Outstanding performance' },
  { letter: 'B', percent: '70 – 79%', points: '3.0', meaning: 'Good – Above average' },
  { letter: 'C', percent: '60 – 69%', points: '2.0', meaning: 'Credit – Satisfactory' },
  { letter: 'D', percent: '50 – 59%', points: '1.0', meaning: 'Pass – Below average but passing' },
  { letter: 'F', percent: 'Below 50%', points: '0.0', meaning: 'Fail – No credit' },
  { letter: 'W', percent: 'N/A', points: '0.0', meaning: 'Withdrawal – No credit' },
  { letter: 'I', percent: 'N/A', points: '0.0', meaning: 'Incomplete – Temporary' },
  { letter: 'AU', percent: 'N/A', points: '0.0', meaning: 'Audit – No credit' },
]

export const incompleteRules = [
  'Granted only in extraordinary circumstances (e.g., serious illness during final exam period).',
  'Student must complete missing work within 30 days of the end of semester.',
  'If not completed, "I" converts to "F."',
]

export const gpaNotes = [
  'Semester GPA = Σ (Credit Hours × Grade Points) ÷ Σ Credit Hours attempted.',
  'Cumulative GPA (CGPA) = Σ Total Grade Points (all semesters) ÷ Σ Total Credit Hours attempted (all semesters).',
  'Worked example: IFS 101 (3 credits, A) = 12.0 + CHA 102 (3 credits, B) = 9.0 + REL 103 (3 credits, C) = 6.0 → 27.0 ÷ 9 = 3.0.',
]

export const classOfDegree = [
  { classification: 'First Class Honours', range: '3.50 – 4.00' },
  { classification: 'Second Class Honours (Upper Division)', range: '3.00 – 3.49' },
  { classification: 'Second Class Honours (Lower Division)', range: '2.50 – 2.99' },
  { classification: 'Third Class Honours', range: '2.00 – 2.49' },
  { classification: 'Pass', range: '1.50 – 1.99' },
  { classification: 'Fail (no degree)', range: 'Below 1.50' },
]

export const creditHourNotes = [
  'One credit hour requires approximately 45 hours of total student work over a 15-week semester, including in-class contact and out-of-class preparation.',
  'Weekly workload per credit hour: 1 hour in class + 2 hours out-of-class = 3 hours total per week. A 3-credit course ≈ 9 hours total per week.',
  'Full-time undergraduate: 15 credits per semester (15 in-class + 30 out-of-class hours/week). Full-time graduate: 9 credits (9 + 18 hours/week).',
  'Students working full-time (40+ hours/week) are strongly encouraged to enrol part-time (6–9 credits undergraduate, 3–6 credits graduate).',
]

export const academicStatus = [
  { status: 'Active', definition: 'Enrolled in at least one course per regular semester. Good academic and financial standing.', limit: 'N/A' },
  { status: 'Interrupted', definition: 'Approved leave of absence (1–12 months). No enrollment.', limit: 'Maximum 1 year' },
  { status: 'Inactive', definition: 'Extended leave (13–36 months). No enrollment. Reactivation required.', limit: 'Maximum 3 years' },
  { status: 'Withdrawn', definition: 'Permanent withdrawal from institution.', limit: 'N/A' },
  { status: 'Graduated', definition: 'Completed all program requirements.', limit: 'N/A' },
  { status: 'Dismissed', definition: 'Expelled for academic or conduct violations.', limit: 'Permanent' },
]

export const reactivationNote =
  'Students on interrupted or inactive status must submit a written request to the Academic Dean at least 60 days before intended return. Reactivation is not automatic; the Dean may require updated documentation, payment of outstanding fees, or demonstration of continued fitness for study.'

export const attendancePolicy = {
  general: 'Students are expected to attend 100% of class sessions, whether in-person or via Zoom. Presence and participation are essential to the learning process.',
  excused: [
    "Student's own hospitalization or serious illness (doctor's note required)",
    'Death or critical illness of immediate family member',
    'Natural disaster or severe weather preventing travel',
    'Military service or jury duty (official documentation required)',
    "Religious holy days requiring absence (pre-approval required, 14 days' notice)",
  ],
  notExcused: 'Work obligations, family vacations, ministry services, mission trips, counseling sessions, other schoolwork, transportation difficulties, minor illness, or personal appointments.',
  penalties: [
    '1–2 unexcused absences: grade reduction of one letter (e.g., A to B)',
    '3 unexcused absences: automatic failure of course ("F")',
    'Chronic absences (3+ in multiple courses): referral to Academic Dean for probation or dismissal',
  ],
  procedure: [
    'Student emails course instructor before the absence (when possible) and requests permission, not merely informs.',
    'Instructor responds in writing (approval or denial).',
    'If denied, student may appeal in writing to Academic Dean within 48 hours.',
    'Approved absences require make-up work determined by instructor.',
  ],
  tracking: 'Instructors may call roll at any time during class. For Zoom students, visible presence (video on) is required. Students who turn off video or leave the camera frame may be marked absent at instructor\'s discretion.',
}

export const registrationPolicy = {
  schedule: ['Fall semester: July 1 – August 31', 'Spring semester: November 1 – December 31'],
  addDrop: [
    { window: '0–7 days from semester start (add)', refund: '100% of semester fees', notation: 'No notation', grade: 'None' },
    { window: '8–21 days from semester start (drop)', refund: '20% of semester fees', notation: '"W" (Withdrawal)', grade: 'None' },
    { window: '22 days – last day of semester (drop)', refund: 'No refund', notation: '"W" or "WF" (Dean\'s decision)', grade: 'May receive "F"' },
  ],
  lateAdds: 'Courses may be added only within the first 7 calendar days of the semester, with both instructor and Academic Dean approval in writing. Late adds will not be permitted except in extraordinary circumstances.',
  withdrawalPetition: 'Students wishing to withdraw after 8 days must submit a written petition to the Academic Dean explaining circumstances. The Dean consults with the instructor before making a final determination.',
  courseLoad: [
    'Full-time (undergraduate): 12–18 credits per semester',
    'Part-time (undergraduate): 3–9 credits per semester',
    'Full-time (graduate): 9–12 credits per semester',
    'Part-time (graduate): 3–6 credits per semester',
    'Maximum overload: students with CGPA 3.5+ may take up to 21 credits (undergraduate) or 15 credits (graduate) with Dean\'s approval.',
  ],
}

export const zoomPolicy = [
  'Video must be ON for the duration of class — prevents distraction, confirms attendance.',
  'Audio must be ON (mute only when background noise is unavoidable).',
  'Virtual background should be neutral or blurred; students must be visible (face and shoulders).',
  'Chat messages must be on-topic, brief, and respectful.',
  'Prohibited chat use: answering rhetorical questions early, disrespectful challenges, showing off, jokes/memes, personal or political rants, private messaging during class (unless group work).',
  'Consequences: violations may result in removal from the Zoom session, marked absence, and referral to the Academic Dean.',
]

export const auditingPolicy = {
  eligible: [
    'Current students (may audit additional courses beyond load, space permitting)',
    'Community members with academic interest (approval required)',
    'Religious leaders (Christian, Muslim, ATR) with interest in interfaith learning',
    'Retired individuals aged 60+ (50% fee reduction)',
  ],
  fees: '₦30,000 per course (standard); ₦15,000 per course (retired individuals)',
  expectations: [
    'Attend all class meetings (or Zoom/Google Meet sessions); participate at instructor discretion.',
    'No assignments, exams, or grades; no credit earned; no transcript notation (internal record only).',
    'No auditing of required courses that a student will later take for credit.',
    'Auditors must register through the Registrar\'s Office and sign an Audit Agreement.',
  ],
}

export const extensionRetake = {
  extensionGrounds: ['Serious illness or injury', 'Family emergency (death, critical illness)', 'Military or government duty'],
  notGrounds: 'Work pressure, travel, poor time management, multiple assignments due same week.',
  extensionProcedure: [
    'Student submits written extension request to Academic Dean with supporting documentation.',
    'Dean consults with course instructor; decision within 10 business days.',
    'Extension length: maximum 4 weeks (undergraduate) or 8 weeks (graduate).',
    'A grade of "I" (Incomplete) is entered until extension work is completed.',
  ],
  retakes: [
    { scenario: 'Retake after "F" (failing grade)', transcript: 'Both courses shown; both grades included in CGPA', gpa: 'Original "F" remains; new grade added' },
    { scenario: 'Retake after "D" or "C" (passing grade)', transcript: 'Both courses shown', gpa: 'Only the original grade counts in CGPA; new grade excluded (improvement not calculated)' },
    { scenario: 'Retake after "W"', transcript: 'Both courses shown', gpa: '"W" has no grade points; new grade calculated normally' },
  ],
  retakeLimits: 'A course may be retaken once only (maximum two attempts total). Exceptions require Academic Dean approval.',
}

export const gradeAppeals = {
  reports: [
    'Final grades posted in Eskooly within 14 days of final exam.',
    'Students may view unofficial transcript at any time.',
    'Official transcript requests: ₦5,000 per copy (processing 5–7 business days).',
  ],
  grounds: ['Calculation error', 'Application of grading rubric inconsistent with syllabus', 'Bias or discrimination (must provide evidence)', 'Violation of institutional policy'],
  notGrounds: "Disagreement with instructor's academic judgment, desire for a higher grade, effort not reflected in grade.",
  timeline: [
    'Appeal must be filed within 30 calendar days of grade posting.',
    'Step 1: Meet with course instructor to discuss.',
    'Step 2: If unresolved, submit written appeal to Academic Dean with evidence.',
    'Step 3: Dean consults with instructor and (if needed) department head.',
    'Step 4: Dean issues written decision within 15 business days.',
    "Step 5: Student may appeal Dean's decision to Provost (final) within 10 business days.",
  ],
}

export const probationPolicy = {
  triggers: [
    'CGPA falls below 2.0 (undergraduate) or 2.5 (graduate) at the end of any semester; OR',
    'Student fails (receives "F") in two or more courses in a single semester.',
  ],
  terms: [
    'Duration: one semester (renewable once).',
    'Course load limited to 12 credits (undergraduate) or 6 credits (graduate).',
    'Mandatory meeting with academic advisor every two weeks.',
    'May be required to take study skills or remedial courses (non-credit).',
  ],
  removal: 'Student must raise CGPA above threshold or pass all courses with no "F" grades during probation semester.',
  dismissal: [
    'CGPA remains below threshold for two consecutive probation semesters; OR',
    'Student fails all courses in a semester; OR',
    'Student fails the same course twice; OR',
    'Student violates academic integrity policies severely.',
  ],
  dismissedRights: [
    'May not register for courses for one calendar year.',
    'May petition for readmission after one year with a detailed academic improvement plan.',
    'Readmission is not guaranteed.',
    'Second dismissal is permanent.',
  ],
}

export const graduationRequirements = [
  'Complete all required credits for the program.',
  'Achieve minimum CGPA: 1.5 (undergraduate pass), 2.5 (graduate).',
  'Clear all financial obligations (tuition, fees, library fines).',
  'Return all library materials.',
  'Submit graduation application by deadline: Fall graduation July 31; Spring graduation December 31.',
  'Pay graduation fee.',
  'Complete exit interview with Academic Dean.',
]

export const graduationCeremony =
  'Held annually in July and December. Students who complete requirements at any time during the academic year are invited to participate in the next ceremony. Degrees are awarded immediately after the ceremony (or after final clearance for non-participating graduates). Diplomas include the student\'s full name, credential earned, date of conferral, signatures of President, Provost and Registrar, and the institutional seal.'

export const advisingPolicy = [
  'Upon admission, each student is assigned an academic advisor from their department.',
  'Advisors guide course registration each semester, monitor academic progress, discuss career and chaplaincy goals, serve as first point of contact for academic difficulties, and refer students to appropriate resources.',
  'Students must meet with their advisor at least once per semester before registration. Advisor changes may be requested in writing to the Academic Dean.',
]

export const calendarNote =
  'Standard academic year runs January to December. Exact dates are published annually on Eskooly and in the Academic Catalog — check the school website for annual academic updates.'
