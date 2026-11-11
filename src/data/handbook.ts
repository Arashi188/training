// Student handbook content: Code of Conduct and Institutional Policies
// Source: CCTSRC Prospectus 2025-2030, Part Four (§4.1-4.8) and Part Five (§5.1-5.12)

export type HandbookBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'table'; head: string[]; rows: string[][] }

export type HandbookSection = { id: string; part: string; number: string; title: string; blocks: HandbookBlock[] }

export const handbook: HandbookSection[] = [
  // ── PART FOUR: CODE OF CONDUCT ─────────────────────────────────────────
  {
    id: 'general-conduct', part: 'Code of Conduct', number: '4.1', title: 'General Conduct Expectations',
    blocks: [
      { type: 'p', text: 'All students of CCTSRC, as members of an academic community dedicated to interfaith learning and ethical leadership, are expected to:' },
      { type: 'ul', items: [
        'Be honest — Not lie, cheat, steal, or misrepresent themselves or their work.',
        'Be respectful — Treat all individuals with dignity regardless of religion, ethnicity, gender, age, nationality, or socioeconomic status.',
        'Be diligent — Complete academic work on time and to the best of their ability.',
        'Be lawful — Comply with all Nigerian federal, state, and local laws.',
        'Be harmonious — Avoid divisive behavior, gossip, slander, or incitement.',
        'Be responsible — Manage their own affairs (financial, academic, personal) without imposing burdens on others.',
        'Be safe — Not engage in violence, threats, harassment, or reckless behavior.',
        'Be professional — Represent CCTSRC positively in public, online, and in all communications.',
      ] },
      { type: 'p', text: 'Prohibited conduct (non-exhaustive): academic misconduct (plagiarism, cheating, fabrication, unauthorized collaboration); disruptive behavior; harassment (bullying, intimidation, stalking, unwanted contact); violence (physical assault, fighting, threats, weapons on campus); property offenses (theft, vandalism, littering, unauthorized use of facilities); technology misuse (hacking, cyberbullying, inappropriate content, copyright violation); substance abuse; and discrimination (race, religion, gender, ethnicity, disability, age-based harassment).' },
      { type: 'table', head: ['Sanction', 'Description'], rows: [
        ['Written warning', 'Formal letter placed in student file for 1 year.'],
        ['Probation', 'Specified period (1–2 semesters). Further violation triggers suspension.'],
        ['Restitution', 'Financial payment for damage or theft.'],
        ['Loss of privileges', 'Removal from student leadership, library access restricted, etc.'],
        ['Suspension', 'Temporary separation from institution (1–2 semesters). Automatic "W" grades.'],
        ['Expulsion', 'Permanent dismissal. Transcript notation of "Expelled for Conduct."'],
        ['Degree revocation', 'For graduates discovered to have violated policies before graduation.'],
      ] },
    ],
  },
  {
    id: 'interfaith-ethics', part: 'Code of Conduct', number: '4.2', title: 'Interfaith Ethics & Religious Respect (Detailed)',
    blocks: [
      { type: 'p', text: 'This is the most important section of the Code of Conduct. All students, regardless of personal belief, must adhere strictly.' },
      { type: 'p', text: 'Core principle: CCTSRC is an interfaith institution. Christianity, Islam, and African Traditional Religion are taught as academic subjects, not as competing truth claims. No religion is promoted over another.' },
      { type: 'p', text: 'Prohibited actions:' },
      { type: 'ul', items: [
        'Religious mockery or denigration — making fun of, insulting, or belittling any religion, its sacred texts (Bible, Qur\u2019an, oral traditions), its symbols (cross, crescent, kolanuts, etc.), its leaders (pastors, imams, priests, diviners), or its practices (prayer, fasting, sacrifice, etc.).',
        'Forced conversion — attempting to convert any student, staff member, or visitor through coercion, manipulation, pressure, threats, or offers of material benefit. This includes aggressive proselytization, repeated unsolicited invitations to religious services, or claiming that another religion is "false" or "evil."',
        'Disrespect of sacred spaces — disturbing prayer, meditation, or ritual activities; entering designated religious spaces without permission; removing or damaging religious objects.',
        'Inciting religious hatred — speech or action that may incite violence, discrimination, or hostility based on religion, including spreading false information about another religion, promoting religious supremacy, or calling for harm to followers of another faith.',
        'Disruption of religious observances — interfering with reasonable religious practices, including prayer times (Salat), Sabbath observance, holy days (Eid, Christmas, Diwali, etc.), fasting (Ramadan, Lent), or dietary requirements.',
      ] },
      { type: 'p', text: 'Affirmative obligations: learn about other traditions respectfully; use accurate terminology (refer to other religions as they refer to themselves — e.g., "Muslim" not "Mohammedan," "ATR" not "animism" or "juju"); report violations to the Academic Dean or designated officer (retaliation against reporters is a separate violation).' },
      { type: 'table', head: ['Offense', 'Sanction'], rows: [
        ['First violation', 'Written warning + mandatory Interfaith Ethics Training (full day)'],
        ['Second violation', 'Probation (one semester) + monitored conduct + reflection paper'],
        ['Third violation', 'Suspension (one semester) or expulsion (depending on severity)'],
        ['Severe single violation (e.g., inciting violence)', 'Immediate expulsion, no warnings'],
      ] },
    ],
  },
  {
    id: 'technology', part: 'Code of Conduct', number: '4.3', title: 'Technology Policy',
    blocks: [
      { type: 'p', text: 'CCTSRC provides Wi-Fi, computer labs, and Eskooly access for educational purposes only.' },
      { type: 'p', text: 'Prohibited activities (using CCTSRC networks or devices): downloading, viewing, or sharing pornography or sexually explicit content; downloading, sharing, or storing illegal material (child exploitation, stolen data, pirated software); posting defamatory, abusive, threatening, or violence-inciting content; hacking (unauthorized access to accounts, networks, or systems); data gathering or surveillance of other students, faculty, or staff without consent; creating or deploying malicious software; copyright infringement beyond fair use; and cyberbullying.' },
      { type: 'p', text: 'Device seizure: if a student is suspected of violating technology policy, CCTSRC personnel may confiscate the device for investigation. Devices will be returned within 7 days or when the investigation concludes, whichever is sooner, unless law enforcement requires retention.' },
      { type: 'p', text: 'Monitoring: CCTSRC reserves the right to monitor network traffic and Eskooly activity. Students have no expectation of privacy regarding institutional accounts or networks.' },
    ],
  },
  {
    id: 'sexual-harassment', part: 'Code of Conduct', number: '4.4', title: 'Sexual Harassment Policy',
    blocks: [
      { type: 'p', text: 'Sexual harassment is any unwelcome conduct of a sexual nature, including: unwanted sexual advances, touching, or physical contact; requests for sexual favors in exchange for grades, recommendations, or other benefits (quid pro quo); sexually explicit jokes, comments, gestures, or images; repeated unwanted romantic or sexual attention; stalking or surveillance of a sexual nature; distribution of intimate images without consent; and sexual assault or rape.' },
      { type: 'p', text: 'Reporting: students who experience or witness sexual harassment should report to the Academic Dean (primary) or any faculty or staff member (who will forward). Reports are investigated confidentially to the extent possible. Complainants and respondents are both entitled to support and non-retaliation.' },
      { type: 'ul', items: [
        'Complaint received in writing (or verbal, recorded by staff).',
        'Interim measures (adjusting schedules, no-contact orders) may be implemented immediately.',
        'Investigation completed within 14 business days.',
        'Finding of violation leads to sanctions (see 4.1).',
        'Both parties may appeal to the President.',
      ] },
      { type: 'p', text: 'False complaints made with malicious intent are themselves violations of the Code of Conduct. CCTSRC will report sexual assault to Nigerian law enforcement if the complainant consents or if required by law.' },
    ],
  },
  {
    id: 'plagiarism', part: 'Code of Conduct', number: '4.5', title: 'Plagiarism Policy',
    blocks: [
      { type: 'p', text: "Plagiarism is using another person's words, ideas, data, or creative work without proper attribution, presenting it as one's own." },
      { type: 'table', head: ['Type', 'Example', 'Acceptable practice'], rows: [
        ['Direct copying', 'Copying a paragraph from a book into your paper without quotation marks or citation.', 'Use quotation marks, cite author, page number.'],
        ['Paraphrasing without citation', "Rewriting someone else's idea in your own words but not citing the source.", 'Still cite the source of the idea.'],
        ['Mosaic plagiarism', 'Changing a few words in a sentence but keeping the original structure and key terms.', 'Rewrite completely in your own words AND cite.'],
        ['Self-plagiarism', 'Submitting a paper you wrote for a previous course without permission.', 'Ask instructor permission first; cite yourself if allowed.'],
        ['AI plagiarism', 'Submitting AI-generated text (ChatGPT, etc.) as your own without disclosure.', 'Disclose AI use as required by instructor; some courses prohibit AI entirely.'],
        ['Idea theft', 'Using a unique argument, theory, or interpretation from a source without citation.', "Cite the source of the idea, even if you don't quote directly."],
      ] },
      { type: 'p', text: 'Prevention: cite every source using a standard style (Chicago/Turabian for theology, APA for social sciences, MLA for humanities — instructor specifies); when in doubt, cite; keep research notes organized to track sources.' },
      { type: 'table', head: ['Severity', 'Example', 'Sanction'], rows: [
        ['Minor/first offense', 'One uncited sentence; student demonstrates lack of understanding.', 'Written warning + mandatory academic integrity tutorial + resubmission (grade capped)'],
        ['Moderate', 'Several uncited paragraphs; significant portion of assignment.', 'Failing grade on assignment + probation + reflection paper'],
        ['Severe', 'Entire assignment plagiarized; second offense; thesis/dissertation plagiarism.', 'Failing grade in course + suspension (first severe offense) or expulsion (repeat)'],
        ['Post-graduation discovery', 'Degree obtained through plagiarism.', 'Degree revoked, letter placed in file, public notification (if applicable)'],
      ] },
      { type: 'p', text: 'Appeal: students accused of plagiarism may appeal through the Grade Appeals Process (§3.15).' },
    ],
  },
  {
    id: 'dress-code', part: 'Code of Conduct', number: '4.6', title: 'Dress Code',
    blocks: [
      { type: 'p', text: 'Standard: business casual or neat casual.' },
      { type: 'ul', items: [
        'Slacks, khakis, dress pants, clean jeans (no rips, tears, or excessive fading)',
        'Collared shirts (polo, button-down), blouses, modest tops',
        'Closed-toe shoes (sandals permitted but not flip-flops)',
        'Dresses, skirts (knee-length or longer)',
        'Traditional Nigerian attire (agbada, kaftan, buba, iro, etc.) — encouraged',
      ] },
      { type: 'p', text: 'Religious attire: hijab, niqab, turban, kufi, cassock, soutane, dashiki, and other religious garments are always permitted.' },
      { type: 'p', text: 'Prohibited: clothing with offensive words, images, or symbols (including religiously provocative text); excessively revealing clothing (short shorts, crop tops, low necklines, see-through fabrics); clothing promoting drugs, alcohol, violence, or sexual content; pajamas, loungewear, or sleepwear; hats indoors (except religious head coverings).' },
      { type: 'p', text: 'Consequences: students dressed inappropriately will be asked to change or leave campus. Repeated violations result in disciplinary action.' },
    ],
  },
  {
    id: 'food-drink', part: 'Code of Conduct', number: '4.7', title: 'Food & Drink Policy',
    blocks: [
      { type: 'ul', items: [
        'Food: not permitted in classrooms, library, or computer lab.',
        'Covered drinks: permitted in classrooms (water bottles, travel mugs).',
        'Designated eating areas: café (if available), outdoor seating, break room.',
        'Clean-up: students must dispose of trash and wipe surfaces.',
        'Library: no food or drink (including covered drinks) near library materials.',
        'Special accommodation: students with medical conditions (diabetes, etc.) may request an exception from the Academic Dean.',
      ] },
      { type: 'p', text: 'Fasting accommodation: students fasting for Ramadan, Lent, or other religious reasons are not required to eat during class. Instructors should accommodate reasonable requests related to fasting (e.g., no food-centered activities).' },
    ],
  },
  {
    id: 'disciplinary-process', part: 'Code of Conduct', number: '4.8', title: 'Disciplinary Procedures & Sanctions',
    blocks: [
      { type: 'p', text: 'Due process — any student accused of a Code of Conduct violation is entitled to:' },
      { type: 'ul', items: [
        'Written notice of the accusation, including specific policy allegedly violated and known evidence.',
        'Opportunity to respond in writing or in person before any sanction is imposed.',
        'Impartial investigation by someone not involved in the alleged incident.',
        'Appeal of any sanction to the next administrative level.',
      ] },
      { type: 'table', head: ['Step', 'Action', 'Timeframe'], rows: [
        ['1', 'Incident reported or observed.', 'Within 24–48 hours'],
        ['2', 'Preliminary review by Academic Dean (or designee).', '5 business days'],
        ['3', 'Notice to student; student submits written response.', '5 business days'],
        ['4', 'Investigation (interviews, documentation review).', '10 business days'],
        ['5', 'Finding and sanction (if any) issued in writing.', '5 business days after investigation'],
        ['6', 'Student may appeal to Provost (for Dean\u2019s decision) or President (for Provost\u2019s decision).', '10 business days to file appeal'],
        ['7', 'Final decision.', '10 business days after appeal filed'],
      ] },
      { type: 'p', text: 'Emergency interim suspension: if a student poses an immediate threat to safety or significant disruption, the President may suspend the student immediately pending investigation. A hearing must be held within 7 days. Disciplinary records are kept in the student\u2019s confidential file for 7 years after graduation, or permanently if expulsion/revocation.' },
    ],
  },

  // ── PART FIVE: INSTITUTIONAL POLICIES ──────────────────────────────────
  {
    id: 'non-discrimination', part: 'Institutional Policies', number: '5.1', title: 'Non-Discrimination Policy',
    blocks: [
      { type: 'p', text: 'CCTSRC does not discriminate against members, employees, applicants for enrollment or employment, or students on the basis of: race; ethnicity or national origin; color; age; gender (including gender identity and expression, consistent with Nigerian law); disability; marital status; religion or belief (or none).' },
      { type: 'p', text: 'However, as a religious educational institution with a specific interfaith mission, CCTSRC reserves the right to enforce its Interfaith Ethics & Religious Respect policy (§4.2). Students whose conduct violates interfaith ethics — including religious supremacism, denigration of other faiths, or forced conversion attempts — may be disciplined or dismissed, regardless of the student\u2019s personal religion. This policy does not waive any exemptions under Nigerian law for private religious institutions.' },
    ],
  },
  {
    id: 'religion-state', part: 'Institutional Policies', number: '5.2', title: 'Statement on Religious & State Relations',
    blocks: [
      { type: 'p', text: 'CCTSRC operates as a private interfaith institution in Nigeria under the Nigerian Constitution\u2019s guarantee of religious freedom (Section 38). CCTSRC:' },
      { type: 'ul', items: [
        'Does not promote any state religion.',
        'Is independent of all government religious bodies.',
        'Receives no direct government funding (though may accept grants for specific projects).',
        'Does not endorse political candidates or parties.',
        'Complies with all Nigerian laws regarding education, non-discrimination, and public safety.',
      ] },
      { type: 'p', text: "CCTSRC's interfaith model is consistent with Nigerian values of religious tolerance and national unity." },
    ],
  },
  {
    id: 'intellectual-property', part: 'Institutional Policies', number: '5.3', title: 'Intellectual Property Policy',
    blocks: [
      { type: 'p', text: 'Ownership: faculty-created materials (syllabi, lectures, slides, handouts, exams, recorded videos, and other original content) are the intellectual property of the faculty creator, unless otherwise specified in their employment contract. CCTSRC has a non-exclusive license to use these materials for educational purposes. Student-created work (papers, projects, theses, dissertations, presentations) is the intellectual property of the student; CCTSRC retains copies for educational and accreditation purposes. Joint works are co-owned — a written agreement is recommended.' },
      { type: 'p', text: 'Restrictions on students: students may not share, distribute, sell, or publicly post course materials (including instructor notes, slides, recorded lectures) without the instructor\u2019s written permission; may not upload course materials to third-party websites (Course Hero, Chegg, etc.); may not record classes (audio or video) without explicit permission from the instructor. Violations constitute academic misconduct.' },
    ],
  },
  {
    id: 'records', part: 'Institutional Policies', number: '5.4', title: 'Student Records & Confidentiality',
    blocks: [
      { type: 'table', head: ['Record type', 'Retention period'], rows: [
        ['Application materials', '5 years after graduation or last attendance'],
        ['Academic transcripts', 'Permanent'],
        ['Grade records', 'Permanent'],
        ['Disciplinary records', '7 years after graduation or permanently if expulsion'],
        ['Financial records', '7 years after last transaction'],
        ['Correspondence', '3 years'],
      ] },
      { type: 'p', text: 'Access: students may access their own records (except confidential letters of recommendation they waived) by written request to the Registrar. Third parties (parents, spouses, employers, other schools) may access records only with the student\u2019s signed, dated, written consent. Faculty and staff may access records only for legitimate educational or operational purposes. CCTSRC complies with the Nigeria Data Protection Regulation (NDPR) 2019.' },
      { type: 'p', text: 'Directory information (may be released without consent): name; program of study; dates of attendance; degree conferred and date. Students may request to withhold directory information by written notice to the Registrar.' },
    ],
  },
  {
    id: 'international', part: 'Institutional Policies', number: '5.5', title: 'International Students',
    blocks: [
      { type: 'p', text: 'Eligibility: CCTSRC admits international students from any country, subject to Nigerian immigration regulations. Requirements:' },
      { type: 'ul', items: [
        'Valid passport and student visa (CCTSRC provides acceptance letter for visa application).',
        'Proof of English proficiency (if native language is not English): TOEFL (minimum 70 iBT), IELTS (minimum 6.0), or equivalent. Exemption for students from English-speaking countries.',
        'Academic credentials evaluated by a recognized evaluation service (if not from Nigerian system).',
        'Proof of financial support for tuition, fees, and living expenses.',
        'Health insurance (international plan valid in Nigeria).',
        'Contact information in Nigeria (local address, phone number).',
      ] },
      { type: 'p', text: 'Distance international students: must be able to attend live Zoom classes (time zone differences considered) and travel to Ado-Ekiti campus for intensives (at least once per academic year). CCTSRC does not sponsor visas for distance-only students. Support services: international student advising, assistance with residency permits, cultural orientation.' },
    ],
  },
  {
    id: 'learning-needs', part: 'Institutional Policies', number: '5.6', title: 'Students with Learning Needs',
    blocks: [
      { type: 'p', text: 'CCTSRC does not discriminate against students with disabilities or learning differences. Reasonable accommodations are provided as operationally and financially feasible. "Reasonable" means accommodations that do not fundamentally alter the nature of the program, impose an undue financial burden, or require extensive staff or infrastructure changes.' },
      { type: 'ul', items: [
        'Student submits written request for accommodation to Academic Dean at admission or when need arises, with documentation from a qualified professional (doctor, psychologist, educational specialist).',
        'Dean reviews request, consults with relevant faculty, and issues written decision within 30 days.',
        'Implementation of approved accommodations (e.g., extra time on exams — typically 50% additional time, distraction-reduced testing environment, permission to record lectures with confidentiality agreement, priority registration, assistive technology if available).',
      ] },
      { type: 'p', text: 'Not provided: personal tutors, extensive curriculum modification, fundamental alteration of learning outcomes.' },
    ],
  },
  {
    id: 'weather', part: 'Institutional Policies', number: '5.7', title: 'Inclement Weather Policy',
    blocks: [
      { type: 'p', text: 'CCTSRC prioritizes meeting classes. Nigerian weather is generally predictable, but heavy rain, flooding, or harmattan haze may occasionally cause disruptions.' },
      { type: 'ul', items: [
        'Campus closure or class cancellation decisions are made by the President (or designee) by 6:00 AM for morning classes and 12:00 PM for evening classes. Announcements made via Eskooly, student email, and SMS.',
        'When campus is open, individual students may use discretion regarding travel safety. If road conditions are unsafe, student may attend via Zoom instead of in-person — notify instructor and request Zoom attendance before class begins. No penalty for remote attendance when conditions warrant.',
        'Make-up classes: canceled classes will be made up via Zoom or extended class periods, as determined by the instructor within 7 days.',
      ] },
      { type: 'p', text: 'Courage vs. foolhardiness: students are expected to exercise wisdom. Courage means persevering through moderate difficulty. Foolhardiness means risking life or vehicle. Err on the side of safety.' },
    ],
  },
  {
    id: 'medical', part: 'Institutional Policies', number: '5.8', title: 'Medical Emergencies',
    blocks: [
      { type: 'ul', items: [
        'Assess situation — is the person conscious? Breathing? Bleeding severely?',
        'Call for help — Nigerian emergency numbers: 112 (general), 199 (police), or contact campus security.',
        'Provide first aid (if trained) or wait for professionals.',
        'Notify Academic Dean or senior staff member.',
        'Do not move an injured person unless immediate danger (fire, flooding, etc.).',
      ] },
      { type: 'p', text: 'Student obligations: students must disclose any medical conditions that may require emergency response (e.g., severe allergies, epilepsy, diabetes) to the Academic Dean in writing. This information is kept confidential and shared only with relevant personnel. Students are responsible for their own medications (EpiPens, inhalers, etc.).' },
      { type: 'p', text: 'Liability: CCTSRC personnel are not medical professionals. They will make reasonable efforts to assist but are not liable for outcomes beyond their control.' },
    ],
  },
  {
    id: 'safety', part: 'Institutional Policies', number: '5.9', title: 'Safety & Search Policy',
    blocks: [
      { type: 'p', text: 'Search authority: campus security or administration may conduct a search of a student\u2019s belongings (bags, backpacks, electronic devices) if there is reasonable suspicion that the student possesses weapons (guns, knives, explosives); illegal drugs or substances; stolen property; items that could cause immediate harm to self or others; or evidence of a serious policy violation.' },
      { type: 'ul', items: [
        'Student is informed of the reason for the search.',
        'Search is conducted in the presence of the student (if feasible).',
        'A second staff member witnesses the search.',
        'Student signs a record of the search (or refusal to sign is noted).',
        'Confiscated items are logged and stored securely.',
        'Law enforcement is contacted if illegal items are found.',
      ] },
      { type: 'p', text: 'Random, suspicionless searches are not permitted except at campus entry points (e.g., bag checks upon building entry). Students who refuse entry screening may be denied access.' },
      { type: 'p', text: 'Law enforcement: CCTSRC may contact law enforcement for any campus/online criminal activity. Students arrested by law enforcement must notify the Academic Dean within 24 hours (or as soon as possible). CCTSRC may impose its own disciplinary sanctions independent of legal proceedings.' },
    ],
  },
  {
    id: 'disputes', part: 'Institutional Policies', number: '5.10', title: 'Dispute Resolution Policy',
    blocks: [
      { type: 'p', text: 'Biblical and interfaith ethic: CCTSRC encourages peaceful, respectful resolution of disputes without resorting to litigation whenever possible. This is consistent with both religious teachings (Matthew 5:25, Qur\u2019an 49:9-10, ATR principles of community reconciliation) and good practice.' },
      { type: 'ul', items: [
        'Direct communication — the parties attempt to resolve the dispute themselves through honest conversation.',
        'Mediation — if direct communication fails, either party may request mediation through CCTSRC\u2019s designated mediator (a neutral third party, typically the Academic Dean or an external interfaith mediator).',
        'Conciliation — if mediation fails, a conciliation panel (three members: one Christian, one Muslim, one ATR if possible) hears both sides and issues a non-binding recommendation.',
      ] },
      { type: 'p', text: 'Legal action is not prohibited: students retain their legal rights under Nigerian law. CCTSRC strongly encourages exhausting good-faith dispute resolution steps first. No student may be expelled, penalized, or threatened solely for seeking legal redress; however, frivolous or malicious lawsuits brought in bad faith may be subject to disciplinary action independent of the legal proceeding.' },
      { type: 'p', text: 'Arbitration (optional): both parties may voluntarily agree to binding arbitration. Such agreement must be in writing and signed by both parties after the dispute arises (not as a condition of enrollment). Arbitration is not mandatory.' },
    ],
  },
  {
    id: 'liability', part: 'Institutional Policies', number: '5.11', title: 'Liability Release',
    blocks: [
      { type: 'p', text: 'Assumption of risk: by enrolling at CCTSRC, students acknowledge that participation in academic programs, travel to/from campus, and campus/online intensives involves inherent risks (travel accidents, illness, injury, property damage). Students voluntarily assume these risks.' },
      { type: 'p', text: 'Release: to the fullest extent permitted by Nigerian law, students release CCTSRC, its Board of Trustees, officers, employees, and agents from liability for ordinary negligence resulting in injury, illness, death, or property damage. Exceptions (NOT released): gross negligence; willful or intentional misconduct; violation of Nigerian criminal law; sexual assault or harassment.' },
      { type: 'p', text: 'Photo/video permission: students grant CCTSRC permission to use photographs, video recordings, and audio recordings of the student (taken during institutional events, classes, or activities) for promotional, educational, or archival purposes. Students who do not wish to be photographed must notify the Academic Dean in writing. A student may revoke photo/video permission at any time, but CCTSRC is not required to remove previously published materials.' },
    ],
  },
  {
    id: 'enrollment-agreement', part: 'Institutional Policies', number: '5.12', title: 'Student Enrollment Agreement',
    blocks: [
      { type: 'p', text: 'Each academic year, every student must sign the Enrollment Agreement. The agreement affirms that the student:' },
      { type: 'ul', items: [
        'Has received, read, and understood the CCTSRC Student Handbook.',
        'Agrees to abide by all policies, including the Interfaith Ethics Pledge and Code of Conduct.',
        'Accepts financial responsibility for all fees as described in the fee schedule (§3.5).',
        'Understands that CCTSRC is not accredited and that credits may not transfer.',
        'Acknowledges that enrollment is a privilege, not a right, and may be terminated for policy violations.',
        'Agrees to the dispute resolution process (§5.10) before litigation.',
        'Grants photo/video permission (unless revoked in writing).',
      ] },
      { type: 'p', text: 'The Enrollment Agreement is available in Appendix B and on Eskooly.' },
    ],
  },
]

export const ethicsPledge = [
  'Respect for Traditions: I will respect Christianity, Islam, and African Traditional Religion (ATR) as legitimate traditions of study and practice. I will not mock, denigrate, or insult any religion, its sacred texts, symbols, leaders, or practitioners.',
  'Non-Proselytization: I will not attempt to convert any student, staff member, faculty member, or visitor to my religion or worldview. I understand that CCTSRC is an academic, not a missionary, institution.',
  'Academic Engagement: I will engage in the academic study of religion using evidence-based, respectful methods. I will refrain from polemical, apologetic, or hate speech.',
  'Reporting: If I witness a violation of interfaith ethics, I will report it to the Academic Dean or designated officer.',
  'Consequences: I understand that violation of this pledge may result in discipline, including written warning, probation, suspension, or expulsion.',
]
