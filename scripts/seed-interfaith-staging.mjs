#!/usr/bin/env node
/**
 * Seed/upsert interfaith short courses into STAGING Supabase.
 * Additive/idempotent by external_id/slug. Never touches H6 suspect records.
 *
 * Usage:
 *   node scripts/run-with-timeout.mjs --timeout-ms 240000 --log docs/qa/logs/seed-interfaith.log -- node scripts/seed-interfaith-staging.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
loadEnv('.env.agent')
loadEnv('.env.e2e')
loadEnv('.env.local')

const prodRef = process.env.PROD_SUPABASE_REF || ''
const stagingRef = process.env.STAGING_SUPABASE_REF || process.env.SUPABASE_PROJECT_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const editorEmail = process.env.E2E_CONTENT_EDITOR_EMAIL || process.env.E2E_SUPER_ADMIN_EMAIL
const editorPassword = process.env.E2E_CONTENT_EDITOR_PASSWORD || process.env.E2E_SUPER_ADMIN_PASSWORD

if (!url || !anon) { console.error('Missing staging Supabase URL/anon key in env.'); process.exit(2) }
if (prodRef && (url.includes(prodRef) || stagingRef === prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!editorEmail || !editorPassword) { console.error('Missing editor credentials (E2E_CONTENT_EDITOR_* or E2E_SUPER_ADMIN_*).'); process.exit(2) }

const slugify = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course'

const txt = (text) => ({ type: 'paragraph', text })
const h2 = (text) => ({ type: 'heading', level: 2, text })
const take = (text) => ({ type: 'takeaway', text })
const note = (variant, text, title) => ({ type: 'note', variant, ...(title ? { title } : {}), text })
const q = (quiz) => ({ type: 'quiz', quiz })

const L = (id, title, blocks, isPreview = false) => ({ id, title, isPreview, blocks })

const courses = [
  {
    id: 'if-christianity-foundations',
    slug: 'foundations-of-christianity',
    title: 'Foundations of Christianity',
    subtitle: 'Core beliefs, practices, and historical development presented with academic respect.',
    description: 'An introductory, non-confessional overview of Christian beliefs, sacred texts, worship practices, and historical development. Learners examine how Christian communities understand scripture, ethics, community life, and service across diverse contexts.',
    category: 'Christianity',
    level: 'Beginner',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: ['christianity', 'scripture', 'history', 'interfaith'],
    outcomes: ['Describe core Christian beliefs and practices', 'Identify major sources and historical developments', 'Recognize diversity within Christian traditions', 'Apply respectful interfaith understanding'],
    estimatedHours: 4,
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType: 'certificate',
    isPublished: true,
    voice_enabled: true,
    chapters: [
      {
        id: 'if-chr-c1', title: 'Beliefs and Sources', lessons: [
          L('if-chr-l1', 'Sacred Texts and Core Beliefs', [
            txt('Christianity is a global religious tradition centered on the life, teachings, death, and resurrection of Jesus Christ as understood by Christian communities. This course presents the tradition academically and respectfully, recognizing diversity among denominations and cultures.'),
            h2('Scripture and belief'),
            txt('The Bible, composed of the Old and New Testaments, is the primary sacred text for Christians. Core beliefs commonly include the nature of God, the significance of Jesus, salvation, and ethical living, though interpretations vary across traditions.'),
            take('Christian beliefs are grounded in scripture and interpreted through diverse historical and communal traditions.'),
            note('info', 'Academic study describes beliefs respectfully without requiring personal assent.'),
            q({ id: 'if-chr-q1', type: 'single', question: 'Which text is central to Christianity?', options: [{ id: 'a', text: 'The Bible' }, { id: 'b', text: 'The Vedas' }, { id: 'c', text: 'The Tripitaka' }, { id: 'd', text: 'The Analects' }], correctIds: ['a'], explanation: 'The Bible, including Old and New Testaments, is the primary sacred text in Christianity.' }),
          ], true),
          L('if-chr-l2', 'Worship and Community Life', [
            txt('Christian practice often includes prayer, worship gatherings, sacraments or ordinances, reading scripture, and community service. Forms of worship vary widely, from liturgical services to informal gatherings.'),
            h2('Practice in community'),
            txt('Community life can include pastoral care, education, charity, and ethical guidance. Local culture and denomination influence how practices are expressed, while shared commitments often shape communal identity.'),
            take('Christian practice combines worship, community, and service, expressed differently across contexts.'),
            q({ id: 'if-chr-q2', type: 'truefalse', question: 'Christian worship practices are identical in every community.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'Worship and community practices vary across denominations, cultures, and local contexts.' }),
          ]),
          L('if-chr-l3', 'History and Diversity', [
            txt('Christianity developed over two millennia across many regions, producing diverse traditions including Catholic, Orthodox, Protestant, and independent churches. Historical events, language, and culture have shaped theology and practice.'),
            h2('Global diversity'),
            txt('Understanding Christianity requires recognizing internal diversity and avoiding stereotypes. Contemporary Christian communities exist worldwide and engage social, ethical, and interfaith questions in varied ways.'),
            take('Christianity is historically and globally diverse, requiring careful and contextual understanding.'),
            note('tip', 'When studying a tradition, ask which community, period, and context is being described.'),
            q({ id: 'if-chr-q3', type: 'multi', question: 'Which statements reflect responsible study of Christianity? Select all that apply.', options: [{ id: 'a', text: 'Recognize internal diversity' }, { id: 'b', text: 'Consider historical context' }, { id: 'c', text: 'Assume all Christians practice identically' }, { id: 'd', text: 'Avoid stereotypes' }], correctIds: ['a', 'b', 'd'], explanation: 'Responsible study recognizes diversity, context, and avoids overgeneralization.' }),
          ]),
        ]
      },
      {
        id: 'if-chr-c2', title: 'Ethics and Interfaith Engagement', lessons: [
          L('if-chr-l4', 'Ethical Themes', [
            txt('Christian ethics often emphasize love, justice, compassion, forgiveness, and responsibility toward others. Different communities may apply these values differently in social and personal contexts.'),
            h2('Values in practice'),
            txt('Ethical reflection can involve scripture, tradition, reason, and lived experience. In interfaith settings, understanding these sources helps explain how Christians approach moral questions.'),
            take('Christian ethical reflection draws on multiple sources and is expressed in diverse ways.'),
            q({ id: 'if-chr-q4', type: 'single', question: 'Which is a common theme in Christian ethics?', options: [{ id: 'a', text: 'Compassion' }, { id: 'b', text: 'Avoiding all community responsibility' }, { id: 'c', text: 'Rejecting reflection' }, { id: 'd', text: 'Ignoring others' }], correctIds: ['a'], explanation: 'Compassion is a widely emphasized ethical theme, though expressed differently across communities.' }),
          ]),
          L('if-chr-l5', 'Respectful Dialogue', [
            txt('In interfaith dialogue, Christians may share beliefs while listening respectfully to others. Dialogue is most constructive when participants represent their own tradition honestly and avoid speaking for others.'),
            h2('Listening and integrity'),
            txt('Respectful engagement includes asking fair questions, acknowledging differences, and seeking common ground where appropriate without erasing important distinctions.'),
            take('Constructive interfaith dialogue combines honest self-representation with respectful listening.'),
            q({ id: 'if-chr-q5', type: 'truefalse', question: 'Interfaith dialogue requires participants to abandon their own beliefs.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'Dialogue invites understanding and respect, not the abandonment of personal convictions.' }),
          ]),
          L('if-chr-l6', 'Christianity in Plural Societies', [
            txt('Christians live in plural societies alongside people of many traditions and none. Responsible participation includes civic respect, cooperation on shared concerns, and commitment to peaceful coexistence.'),
            h2('Shared civic life'),
            txt('Understanding how Christian communities engage public life can support collaboration in education, health, social care, and peacebuilding initiatives.'),
            take('In plural societies, Christian communities can contribute to shared life through respectful cooperation.'),
            q({ id: 'if-chr-q6', type: 'single', question: 'What supports peaceful coexistence in plural societies?', options: [{ id: 'a', text: 'Stereotyping others' }, { id: 'b', text: 'Respectful cooperation on shared concerns' }, { id: 'c', text: 'Refusing dialogue' }, { id: 'd', text: 'Ignoring diversity' }], correctIds: ['b'], explanation: 'Respectful cooperation and dialogue support peaceful coexistence across differences.' }),
          ]),
        ]
      }
    ]
  },
  {
    id: 'if-islamic-traditions',
    slug: 'islamic-traditions-and-cultures',
    title: 'Islamic Traditions & Cultures',
    subtitle: 'An academic introduction to Islamic beliefs, practices, and cultural expressions.',
    description: 'This non-confessional course introduces Islamic beliefs, practices, texts, and diverse cultural expressions. Learners explore core concepts such as faith, prayer, community, and ethics while recognizing diversity across Muslim communities worldwide.',
    category: 'Islam',
    level: 'Beginner',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: ['islam', 'quran', 'culture', 'interfaith'],
    outcomes: ['Describe core Islamic beliefs and practices', 'Recognize diversity in Muslim cultures and traditions', 'Identify key sources and ethical themes', 'Engage Islamic traditions with respectful understanding'],
    estimatedHours: 4,
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType: 'certificate',
    isPublished: true,
    voice_enabled: true,
    chapters: [
      {
        id: 'if-isl-c1', title: 'Faith and Practice', lessons: [
          L('if-isl-l1', 'Core Beliefs and the Qur’an', [
            txt('Islam is a monotheistic tradition centered on belief in God (Allah) and the prophetic message received by Muhammad as understood by Muslims. The Qur’an is the central sacred text, and the Hadith literature also plays an important role in many communities.'),
            h2('Sources of understanding'),
            txt('Muslim beliefs and practices are interpreted through scholarship, community traditions, and lived experience. Academic study should recognize both shared foundations and diversity of interpretation.'),
            take('Islamic tradition is rooted in the Qur’an and prophetic teachings, interpreted across diverse communities.'),
            note('info', 'Use respectful terms and avoid treating one cultural expression as representative of all Muslims.'),
            q({ id: 'if-isl-q1', type: 'single', question: 'What is the central sacred text of Islam?', options: [{ id: 'a', text: 'The Qur’an' }, { id: 'b', text: 'The Torah' }, { id: 'c', text: 'The Dhammapada' }, { id: 'd', text: 'The Guru Granth Sahib' }], correctIds: ['a'], explanation: 'The Qur’an is the central sacred text in Islam.' }),
          ], true),
          L('if-isl-l2', 'Practices and Community', [
            txt('Many Muslims observe practices commonly described as the Five Pillars, including declaration of faith, prayer, charity, fasting in Ramadan, and pilgrimage when able. Practices may vary by context, school of thought, and personal circumstance.'),
            h2('Lived practice'),
            txt('Community life often includes worship at mosques, family traditions, education, and social responsibility. Cultural expressions of Islam differ across regions such as Africa, the Middle East, Asia, Europe, and the Americas.'),
            take('Islamic practice includes shared pillars and diverse cultural expressions.'),
            q({ id: 'if-isl-q2', type: 'truefalse', question: 'All Muslim cultural practices are identical worldwide.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'Muslim communities share core practices but express them differently across cultures and contexts.' }),
          ]),
          L('if-isl-l3', 'Ethics and Social Responsibility', [
            txt('Islamic ethics often emphasize justice, compassion, honesty, and responsibility toward others. Concepts such as charity and community welfare are important in many Muslim contexts.'),
            h2('Ethical values'),
            txt('Ethical reasoning may draw on Qur’anic teachings, prophetic traditions, legal scholarship, and communal values. Understanding this diversity helps avoid simplistic representations.'),
            take('Islamic ethics combines spiritual values and social responsibility, interpreted in varied contexts.'),
            q({ id: 'if-isl-q3', type: 'multi', question: 'Which approaches support respectful study of Islamic traditions? Select all that apply.', options: [{ id: 'a', text: 'Recognize diversity' }, { id: 'b', text: 'Use reliable sources' }, { id: 'c', text: 'Rely on stereotypes' }, { id: 'd', text: 'Consider cultural context' }], correctIds: ['a', 'b', 'd'], explanation: 'Respectful study uses reliable sources and recognizes diversity and context.' }),
          ]),
        ]
      },
      {
        id: 'if-isl-c2', title: 'Culture and Interfaith Understanding', lessons: [
          L('if-isl-l4', 'Diversity within Islam', [
            txt('Muslims belong to diverse communities, including Sunni, Shia, and other groups, with varied theological, legal, and cultural traditions. Internal diversity is a normal part of religious history.'),
            h2('Internal plurality'),
            txt('Responsible interfaith engagement avoids treating Muslims as a monolith. Listening to local voices and recognizing different experiences is essential.'),
            take('Internal diversity is central to understanding Islamic traditions accurately.'),
            q({ id: 'if-isl-q4', type: 'single', question: 'Why is it important to recognize diversity within Islam?', options: [{ id: 'a', text: 'Because all Muslims have identical views' }, { id: 'b', text: 'Because communities differ in interpretation, culture, and practice' }, { id: 'c', text: 'Because diversity is irrelevant' }, { id: 'd', text: 'Because only one context exists' }], correctIds: ['b'], explanation: 'Muslim communities vary in interpretation, culture, and lived practice.' }),
          ]),
          L('if-isl-l5', 'Respectful Interfaith Dialogue', [
            txt('Interfaith dialogue involving Muslim participants benefits from respectful language, accurate representation, and willingness to learn. Dialogue should address both shared values and real differences with care.'),
            h2('Dialogue in practice'),
            txt('Asking open questions and avoiding assumptions helps create trust. Dialogue is not about winning arguments but building understanding and cooperation.'),
            take('Respectful dialogue with Muslim communities requires accuracy, humility, and listening.'),
            q({ id: 'if-isl-q5', type: 'truefalse', question: 'Respectful interfaith dialogue should avoid stereotypes and assumptions.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['t'], explanation: 'Avoiding stereotypes and assumptions is essential for respectful and accurate dialogue.' }),
          ]),
          L('if-isl-l6', 'Muslims in Plural Societies', [
            txt('Muslims contribute to plural societies through education, business, civic life, arts, and community service. Understanding these contributions challenges reductionist narratives and supports social cohesion.'),
            h2('Shared society'),
            txt('Interfaith collaboration can address shared concerns such as poverty, education, and peacebuilding while respecting religious differences.'),
            take('Muslim participation in plural societies highlights opportunities for respectful cooperation and shared responsibility.'),
            q({ id: 'if-isl-q6', type: 'single', question: 'What can interfaith collaboration support in plural societies?', options: [{ id: 'a', text: 'Shared concerns like education and peacebuilding' }, { id: 'b', text: 'Stereotyping' }, { id: 'c', text: 'Exclusion' }, { id: 'd', text: 'Misinformation' }], correctIds: ['a'], explanation: 'Collaboration can address shared social concerns while respecting differences.' }),
          ]),
        ]
      }
    ]
  },
  {
    id: 'if-hinduism-buddhism-comparative',
    slug: 'hinduism-buddhism-comparative-perspectives',
    title: 'Hinduism & Buddhism: Comparative Perspectives',
    subtitle: 'Comparative, non-confessional study of two major Eastern traditions.',
    description: 'A diploma-level comparative introduction to Hindu and Buddhist traditions, examining origins, core concepts, practices, and ethical frameworks. The course emphasizes respectful comparison, internal diversity, and historical context.',
    category: 'Eastern Traditions',
    level: 'Intermediate',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: ['hinduism', 'buddhism', 'comparative', 'eastern traditions'],
    outcomes: ['Compare key concepts in Hindu and Buddhist traditions', 'Recognize diversity within each tradition', 'Analyze practices and ethical frameworks respectfully', 'Apply comparative methods without oversimplification'],
    estimatedHours: 6,
    certificateEnabled: true,
    certificatePassMark: 85,
    credentialType: 'diploma',
    isPublished: true,
    voice_enabled: true,
    chapters: [
      {
        id: 'if-hb-c1', title: 'Foundations and Texts', lessons: [
          L('if-hb-l1', 'Origins and Sacred Sources', [
            txt('Hinduism and Buddhism are distinct traditions with complex histories. Hindu traditions draw on texts such as the Vedas, Upanishads, Bhagavad Gita, and many others. Buddhism traces its origins to Siddhartha Gautama (the Buddha) and includes diverse canons such as the Pali Canon and Mahayana sutras.'),
            h2('Distinct yet sometimes in conversation'),
            txt('Comparative study should avoid collapsing one tradition into the other. It can, however, examine historical interactions and shared cultural contexts in parts of Asia.'),
            take('Hinduism and Buddhism have distinct sources and histories, with some shared cultural contexts.'),
            note('info', 'Comparative study requires careful attention to terms that may look similar but have different meanings.'),
            q({ id: 'if-hb-q1', type: 'single', question: 'What is a responsible approach to comparing Hinduism and Buddhism?', options: [{ id: 'a', text: 'Treat them as identical' }, { id: 'b', text: 'Recognize both distinctions and historical context' }, { id: 'c', text: 'Ignore primary sources' }, { id: 'd', text: 'Use stereotypes' }], correctIds: ['b'], explanation: 'Responsible comparison recognizes distinctions, internal diversity, and historical context.' }),
          ], true),
          L('if-hb-l2', 'Core Concepts', [
            txt('Hindu traditions include concepts such as dharma, karma, samsara, moksha, and diverse understandings of the divine. Buddhist traditions often emphasize the Four Noble Truths, Eightfold Path, impermanence, and liberation from suffering, with variation across schools.'),
            h2('Comparing carefully'),
            txt('Some terms appear in both traditions but carry different meanings. Comparative learning should define terms within each tradition before drawing connections.'),
            take('Key concepts may overlap in vocabulary but require tradition-specific understanding.'),
            q({ id: 'if-hb-q2', type: 'truefalse', question: 'Shared vocabulary always means identical meaning across religious traditions.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'Similar terms can have different meanings in different traditions and contexts.' }),
          ]),
          L('if-hb-l3', 'Practices and Communities', [
            txt('Hindu practice may include puja, meditation, festivals, pilgrimage, and devotion, varying by region and community. Buddhist practice may include meditation, ethical precepts, monastic life, rituals, and study, varying across Theravada, Mahayana, Vajrayana, and other communities.'),
            h2('Lived diversity'),
            txt('Both traditions are internally diverse and globally practiced. Studying lived practice helps avoid text-only or stereotype-based understanding.'),
            take('Both traditions encompass diverse practices shaped by community, region, and school.'),
            q({ id: 'if-hb-q3', type: 'multi', question: 'Which factors shape religious practice? Select all that apply.', options: [{ id: 'a', text: 'Community and school' }, { id: 'b', text: 'Region and culture' }, { id: 'c', text: 'A single universal template' }, { id: 'd', text: 'Historical context' }], correctIds: ['a', 'b', 'd'], explanation: 'Practice is shaped by community, culture, region, and history.' }),
          ]),
        ]
      },
      {
        id: 'if-hb-c2', title: 'Ethics and Comparative Method', lessons: [
          L('if-hb-l4', 'Ethical Frameworks', [
            txt('Hindu ethics may engage dharma, ahimsa, duty, and devotion in context-specific ways. Buddhist ethics often emphasize compassion, non-harm, mindfulness, and the precepts. Both traditions value ethical development, though frameworks and foundations differ.'),
            h2('Ethics in context'),
            txt('Comparative ethics should describe each framework on its own terms before identifying similarities or differences.'),
            take('Hindu and Buddhist ethics share concerns like non-harm but articulate them through different frameworks.'),
            q({ id: 'if-hb-q4', type: 'single', question: 'What is a good first step in comparative ethics?', options: [{ id: 'a', text: 'Assume both systems are the same' }, { id: 'b', text: 'Describe each framework on its own terms' }, { id: 'c', text: 'Ignore context' }, { id: 'd', text: 'Use only stereotypes' }], correctIds: ['b'], explanation: 'Understanding each framework on its own terms supports fair comparison.' }),
          ]),
          L('if-hb-l5', 'Comparative Method Without Oversimplification', [
            txt('Comparative religious study can illuminate similarities and differences, but oversimplification can distort meaning. Good comparison uses clear criteria, contextual evidence, and humility about limits.'),
            h2('Method matters'),
            txt('Scholars often compare themes such as suffering, liberation, ritual, or community while acknowledging differences in language, history, and doctrine.'),
            take('Sound comparative method balances insight with caution against oversimplification.'),
            note('warning', 'Avoid ranking traditions; comparative study aims at understanding, not superiority claims.'),
            q({ id: 'if-hb-q5', type: 'truefalse', question: 'Comparative religious study should aim to rank traditions from best to worst.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'Comparative study seeks understanding, not ranking traditions.' }),
          ]),
          L('if-hb-l6', 'Interfaith Learning and Respect', [
            txt('Learning about Hindu and Buddhist traditions can strengthen interfaith literacy and respectful engagement. It helps learners communicate carefully, ask better questions, and recognize the lived realities of practitioners.'),
            h2('From knowledge to respect'),
            txt('Respectful learning supports peaceful coexistence and collaboration in diverse societies, especially when learners remain attentive to internal diversity and self-representation.'),
            take('Interfaith literacy grows through careful study, humility, and respect for practitioners’ self-understanding.'),
            q({ id: 'if-hb-q6', type: 'multi', question: 'Which habits support respectful interfaith learning? Select all that apply.', options: [{ id: 'a', text: 'Listen to practitioners' }, { id: 'b', text: 'Avoid stereotypes' }, { id: 'c', text: 'Assume one text represents everyone' }, { id: 'd', text: 'Attend to context' }], correctIds: ['a', 'b', 'd'], explanation: 'Respectful learning involves listening, context, and avoiding stereotypes.' }),
          ]),
        ]
      }
    ]
  },
  {
    id: 'if-indigenous-atr',
    slug: 'indigenous-african-traditional-religions',
    title: 'Indigenous & African Traditional Religions',
    subtitle: 'Respectful, context-aware study of Indigenous and African Traditional religious traditions.',
    description: 'This course introduces Indigenous and African Traditional Religions with academic respect and cultural sensitivity. Learners explore worldview, ritual, community, oral traditions, and ethical values while avoiding stereotypes and recognizing local diversity.',
    category: 'African Traditional Religions',
    level: 'Beginner',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: ['indigenous', 'african traditional religion', 'culture', 'interfaith'],
    outcomes: ['Describe key features of Indigenous and African Traditional Religions', 'Recognize diversity and local context', 'Understand the role of oral tradition, ritual, and community', 'Apply respectful, non-stereotyping study methods'],
    estimatedHours: 4,
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType: 'certificate',
    isPublished: true,
    voice_enabled: true,
    chapters: [
      {
        id: 'if-atr-c1', title: 'Worldviews and Community', lessons: [
          L('if-atr-l1', 'Worldview and Sacred Life', [
            txt('Indigenous and African Traditional Religions encompass diverse traditions rooted in specific communities, lands, histories, and languages. Many emphasize relationships among the sacred, community, ancestors, nature, and daily life.'),
            h2('Context matters'),
            txt('There is no single “Indigenous religion” or one uniform African Traditional Religion. Responsible study attends to local names, practices, and meanings, avoiding broad generalizations.'),
            take('Indigenous and African Traditional Religions are diverse and deeply contextual traditions.'),
            note('warning', 'Avoid treating diverse local traditions as one uniform system.'),
            q({ id: 'if-atr-q1', type: 'truefalse', question: 'There is one single uniform African Traditional Religion practiced identically everywhere.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'African Traditional Religions are diverse and vary by community, place, and history.' }),
          ], true),
          L('if-atr-l2', 'Oral Tradition and Knowledge', [
            txt('Many Indigenous and African traditions transmit knowledge through oral histories, proverbs, songs, rituals, and community memory. Oral tradition is a sophisticated and reliable form of cultural transmission in its contexts.'),
            h2('Ways of knowing'),
            txt('Academic study should respect oral sources and community authorities, recognizing that not all knowledge is written in the same way or intended for public circulation.'),
            take('Oral tradition is a central and respected mode of knowledge transmission in many Indigenous and African traditions.'),
            q({ id: 'if-atr-q2', type: 'single', question: 'What is an appropriate way to view oral tradition in these contexts?', options: [{ id: 'a', text: 'As an unreliable form of knowledge' }, { id: 'b', text: 'As a meaningful and contextually grounded mode of transmission' }, { id: 'c', text: 'As irrelevant to religion' }, { id: 'd', text: 'As identical to written textbooks' }], correctIds: ['b'], explanation: 'Oral traditions are meaningful, contextual modes of knowledge transmission and should be respected.' }),
          ]),
          L('if-atr-l3', 'Ritual, Community, and Place', [
            txt('Rituals, festivals, rites of passage, and communal practices often connect people to ancestors, community responsibilities, and place. Land and environment can be spiritually and culturally significant.'),
            h2('Community-centered practice'),
            txt('Understanding these practices requires sensitivity to local meaning and to what may be sacred, private, or restricted.'),
            take('Ritual and place are often central to community life in Indigenous and African Traditional Religions.'),
            q({ id: 'if-atr-q3', type: 'multi', question: 'Which considerations are important when studying Indigenous/African Traditional Religions? Select all that apply.', options: [{ id: 'a', text: 'Local context' }, { id: 'b', text: 'Respect for sacred or restricted knowledge' }, { id: 'c', text: 'Assuming all practices are the same' }, { id: 'd', text: 'Community self-understanding' }], correctIds: ['a', 'b', 'd'], explanation: 'Respectful study attends to local context, community understanding, and boundaries around sacred knowledge.' }),
          ]),
        ]
      },
      {
        id: 'if-atr-c2', title: 'Ethics, Respect, and Dialogue', lessons: [
          L('if-atr-l4', 'Ethics and Responsibility', [
            txt('Many Indigenous and African traditional ethical systems emphasize community responsibility, respect for elders and ancestors, harmony, justice, and care for relationships. Ethical values are often lived through communal practice.'),
            h2('Relational ethics'),
            txt('Ethical understanding should be grounded in specific community contexts rather than broad assumptions.'),
            take('Ethical life in these traditions is often relational, communal, and context-specific.'),
            q({ id: 'if-atr-q4', type: 'single', question: 'A responsible description of ethics in these traditions should be:', options: [{ id: 'a', text: 'Context-specific and community-aware' }, { id: 'b', text: 'Based on stereotypes' }, { id: 'c', text: 'Detached from community life' }, { id: 'd', text: 'Uniform across all places' }], correctIds: ['a'], explanation: 'Ethical practices should be understood in their specific communal and cultural contexts.' }),
          ]),
          L('if-atr-l5', 'Avoiding Stereotypes and Harm', [
            txt('Historically, Indigenous and African traditions have often been misrepresented through colonial or biased frameworks. Respectful study challenges derogatory stereotypes and uses accurate, community-informed language.'),
            h2('Responsible representation'),
            txt('Scholars and learners should be careful about sources, terminology, and power dynamics. Listening to practitioners and community scholars is key.'),
            take('Respectful study actively resists stereotypes and centers accurate, community-informed representation.'),
            note('warning', 'Avoid sensational or derogatory language when describing religious practices.'),
            q({ id: 'if-atr-q5', type: 'truefalse', question: 'Using community-informed and respectful language is important when studying these traditions.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['t'], explanation: 'Respectful language and community-informed sources help prevent harm and misrepresentation.' }),
          ]),
          L('if-atr-l6', 'Dialogue in Plural Contexts', [
            txt('In plural societies, Indigenous and African Traditional Religions are part of shared civic and cultural life. Interfaith dialogue should include these traditions with the same respect afforded to other religions.'),
            h2('Inclusive dialogue'),
            txt('Inclusive dialogue recognizes historical marginalization, values local knowledge, and supports cooperation on shared concerns such as community wellbeing, justice, and environmental stewardship.'),
            take('Inclusive interfaith dialogue respects Indigenous and African Traditional Religions as living traditions in plural societies.'),
            q({ id: 'if-atr-q6', type: 'single', question: 'What does inclusive interfaith dialogue require?', options: [{ id: 'a', text: 'Excluding Indigenous traditions' }, { id: 'b', text: 'Respecting Indigenous and African Traditional Religions as living traditions' }, { id: 'c', text: 'Using only stereotypes' }, { id: 'd', text: 'Ignoring historical context' }], correctIds: ['b'], explanation: 'Inclusive dialogue gives respectful attention to Indigenous and African Traditional Religions as living traditions.' }),
          ]),
        ]
      }
    ]
  },
  {
    id: 'if-judaism-introduction',
    slug: 'introduction-to-judaism',
    title: 'Introduction to Judaism',
    subtitle: 'Foundational, non-confessional overview of Jewish belief, practice, and history.',
    description: 'An academic introduction to Judaism, covering core beliefs, texts, practices, holidays, ethical values, and historical diversity. The course presents Jewish traditions respectfully and recognizes diversity across communities and movements.',
    category: 'Judaism',
    level: 'Beginner',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: ['judaism', 'torah', 'tradition', 'interfaith'],
    outcomes: ['Identify core Jewish texts, beliefs, and practices', 'Recognize diversity across Jewish communities', 'Understand key ethical and communal themes', 'Engage Jewish traditions with informed respect'],
    estimatedHours: 4,
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType: 'certificate',
    isPublished: true,
    voice_enabled: true,
    chapters: [
      {
        id: 'if-jud-c1', title: 'Texts, Beliefs, and Practice', lessons: [
          L('if-jud-l1', 'Core Texts and Beliefs', [
            txt('Judaism is an ancient monotheistic tradition with a rich history of belief, practice, and scholarship. Central texts include the Torah, Tanakh, and rabbinic literature such as the Talmud, which are studied and interpreted in diverse ways.'),
            h2('Text and tradition'),
            txt('Jewish beliefs often include covenant, ethical responsibility, and communal life. Expressions of belief and practice vary among Orthodox, Conservative, Reform, Reconstructionist, and other Jewish communities.'),
            take('Judaism is grounded in foundational texts and diverse traditions of interpretation and practice.'),
            note('info', 'Avoid presenting one Jewish movement as the only authentic form of Judaism.'),
            q({ id: 'if-jud-q1', type: 'single', question: 'Which text is foundational in Judaism?', options: [{ id: 'a', text: 'The Torah' }, { id: 'b', text: 'The Qur’an' }, { id: 'c', text: 'The Bhagavad Gita' }, { id: 'd', text: 'The Analects' }], correctIds: ['a'], explanation: 'The Torah is a foundational text in Judaism.' }),
          ], true),
          L('if-jud-l2', 'Practice and Community Life', [
            txt('Jewish practice may include Sabbath observance, prayer, dietary practices, lifecycle rituals, and holidays such as Passover, Rosh Hashanah, Yom Kippur, and Sukkot. Observance varies by community and individual.'),
            h2('Living tradition'),
            txt('Community institutions such as synagogues, schools, and family practices play important roles in sustaining Jewish life and learning.'),
            take('Jewish practice is lived through community, ritual, calendar, and diverse forms of observance.'),
            q({ id: 'if-jud-q2', type: 'truefalse', question: 'All Jewish communities observe practices in exactly the same way.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['f'], explanation: 'Jewish practice varies across communities, movements, and individuals.' }),
          ]),
          L('if-jud-l3', 'History and Diversity', [
            txt('Jewish history spans many regions and experiences, including periods of flourishing, migration, persecution, and renewal. Jewish communities have developed diverse cultural traditions, including Ashkenazi, Sephardi, Mizrahi, and others.'),
            h2('Diverse histories'),
            txt('Understanding this diversity helps counter stereotypes and supports accurate, respectful learning.'),
            take('Jewish tradition is historically rich and internally diverse across cultures and communities.'),
            q({ id: 'if-jud-q3', type: 'multi', question: 'Which statements are accurate? Select all that apply.', options: [{ id: 'a', text: 'Judaism has diverse communities and movements' }, { id: 'b', text: 'Jewish history includes many regions and experiences' }, { id: 'c', text: 'All Jewish culture is identical' }, { id: 'd', text: 'Context matters in understanding tradition' }], correctIds: ['a', 'b', 'd'], explanation: 'Judaism includes diverse communities, histories, and contexts.' }),
          ]),
        ]
      },
      {
        id: 'if-jud-c2', title: 'Ethics and Interfaith Respect', lessons: [
          L('if-jud-l4', 'Ethical Values', [
            txt('Jewish ethics often emphasize justice, charity, repair of the world (tikkun olam in many contexts), responsibility, and care for community. Ethical interpretation is informed by text, tradition, and reasoned discussion.'),
            h2('Ethics in practice'),
            txt('Different Jewish communities may emphasize or apply ethical principles in different ways, but ethical reflection is a central part of Jewish life and learning.'),
            take('Jewish ethics emphasizes justice, responsibility, and communal care through ongoing interpretation.'),
            q({ id: 'if-jud-q4', type: 'single', question: 'Which theme is commonly associated with Jewish ethics?', options: [{ id: 'a', text: 'Justice and responsibility' }, { id: 'b', text: 'Ignoring community' }, { id: 'c', text: 'Rejecting learning' }, { id: 'd', text: 'Avoiding ethical reflection' }], correctIds: ['a'], explanation: 'Justice and responsibility are commonly emphasized in Jewish ethical traditions.' }),
          ]),
          L('if-jud-l5', 'Respectful Communication', [
            txt('Respectful interfaith engagement with Jewish communities requires accurate language, awareness of antisemitism, and attention to how Jewish people describe their own traditions and experiences.'),
            h2('Care with language'),
            txt('Avoid stereotypes, tokenism, or reducing Judaism to a single political or cultural narrative. Listening and learning from Jewish voices supports respectful understanding.'),
            take('Respectful communication requires accuracy, sensitivity, and attention to Jewish self-representation.'),
            note('warning', 'Be careful not to repeat stereotypes or harmful assumptions about Jewish people or Judaism.'),
            q({ id: 'if-jud-q5', type: 'truefalse', question: 'Respectful study of Judaism should avoid stereotypes and listen to Jewish voices.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['t'], explanation: 'Respectful study depends on accurate representation and listening to Jewish voices.' }),
          ]),
          L('if-jud-l6', 'Judaism in Interfaith Contexts', [
            txt('Jewish communities participate in interfaith dialogue and social cooperation in many societies. Shared work can address community needs while maintaining respect for theological and cultural differences.'),
            h2('Cooperation and respect'),
            txt('Interfaith understanding grows when participants learn accurate basics, ask respectful questions, and build relationships over time.'),
            take('Interfaith cooperation is strengthened by accurate knowledge, respect, and sustained relationships.'),
            q({ id: 'if-jud-q6', type: 'single', question: 'What strengthens interfaith understanding?', options: [{ id: 'a', text: 'Stereotypes' }, { id: 'b', text: 'Accurate knowledge and respectful relationships' }, { id: 'c', text: 'Avoiding all dialogue' }, { id: 'd', text: 'Speaking for others' }], correctIds: ['b'], explanation: 'Accurate knowledge and respectful relationships support interfaith understanding.' }),
          ]),
        ]
      }
    ]
  },
  {
    id: 'if-comparative-interfaith-ethics',
    slug: 'comparative-interfaith-ethics',
    title: 'Comparative Interfaith Ethics',
    subtitle: 'Diploma-level comparative study of ethical themes across world religious traditions.',
    description: 'This diploma course explores ethical themes across world religious traditions, including compassion, justice, responsibility, peacebuilding, and human dignity. Learners compare approaches respectfully, attend to internal diversity, and apply ethical reasoning in plural contexts.',
    category: 'Comparative Interfaith Ethics',
    level: 'Advanced',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: ['ethics', 'interfaith', 'comparative', 'peacebuilding'],
    outcomes: ['Compare ethical themes across traditions respectfully', 'Analyze ethical questions in plural contexts', 'Recognize diversity within and across traditions', 'Apply interfaith ethical reasoning to real-world scenarios'],
    estimatedHours: 8,
    certificateEnabled: true,
    certificatePassMark: 85,
    credentialType: 'diploma',
    isPublished: true,
    voice_enabled: true,
    chapters: [
      {
        id: 'if-eth-c1', title: 'Ethical Foundations Across Traditions', lessons: [
          L('if-eth-l1', 'Human Dignity and Responsibility', [
            txt('Many religious traditions affirm human dignity and moral responsibility, though they ground these commitments in different sources and concepts. Comparative ethics examines these similarities and differences without reducing traditions to the same claim.'),
            h2('Comparing with care'),
            txt('A respectful comparison identifies shared moral concerns while acknowledging different theological, philosophical, or cultural foundations.'),
            take('Shared ethical concerns can coexist with different foundations across traditions.'),
            note('info', 'Comparison should clarify, not flatten, differences.'),
            q({ id: 'if-eth-q1', type: 'single', question: 'What is a key principle of comparative interfaith ethics?', options: [{ id: 'a', text: 'Flatten all traditions into one' }, { id: 'b', text: 'Compare respectfully while recognizing differences' }, { id: 'c', text: 'Ignore sources' }, { id: 'd', text: 'Rank traditions' }], correctIds: ['b'], explanation: 'Comparative ethics should be respectful and attentive to both similarities and differences.' }),
          ], true),
          L('if-eth-l2', 'Compassion and Justice', [
            txt('Compassion and justice appear in many traditions, including Christianity, Islam, Judaism, Hinduism, Buddhism, Sikhism, Indigenous traditions, and others. The meaning and application of these values can vary by context.'),
            h2('Shared values, varied expressions'),
            txt('Understanding how communities define and practice compassion and justice helps learners engage ethical conversations with nuance and respect.'),
            take('Compassion and justice are widely shared themes, expressed through diverse traditions and contexts.'),
            q({ id: 'if-eth-q2', type: 'multi', question: 'Which practices improve comparative ethical analysis? Select all that apply.', options: [{ id: 'a', text: 'Attend to context' }, { id: 'b', text: 'Recognize internal diversity' }, { id: 'c', text: 'Assume identical meanings' }, { id: 'd', text: 'Use specific examples carefully' }], correctIds: ['a', 'b', 'd'], explanation: 'Good analysis is contextual, attentive to diversity, and careful with examples.' }),
          ]),
          L('if-eth-l3', 'Peacebuilding and Conflict', [
            txt('Religious traditions can be invoked in conflict, but they also provide resources for peacebuilding, reconciliation, and community repair. Ethical analysis should examine both risks and constructive possibilities.'),
            h2('Complex realities'),
            txt('Peacebuilding requires honest assessment of harm, power, and history, alongside commitments to dialogue, justice, and human dignity.'),
            take('Interfaith ethics addresses both the misuse of religion in conflict and its resources for peacebuilding.'),
            q({ id: 'if-eth-q3', type: 'truefalse', question: 'Interfaith ethical analysis should consider both harmful uses and peacebuilding resources of religion.', options: [{ id: 't', text: 'True' }, { id: 'f', text: 'False' }], correctIds: ['t'], explanation: 'A balanced analysis acknowledges complexity, including harm and constructive resources.' }),
          ]),
        ]
      },
      {
        id: 'if-eth-c2', title: 'Applied Interfaith Ethics', lessons: [
          L('if-eth-l4', 'Ethical Dialogue in Plural Communities', [
            txt('Plural communities face shared ethical challenges such as poverty, discrimination, environmental harm, and public health. Interfaith ethical dialogue can support cooperation while respecting deep differences.'),
            h2('Dialogue toward action'),
            txt('Effective dialogue clarifies terms, identifies shared goals, and establishes respectful processes for disagreement.'),
            take('Ethical dialogue in plural communities can enable cooperation without requiring full agreement.'),
            q({ id: 'if-eth-q4', type: 'single', question: 'What can ethical dialogue in plural communities achieve?', options: [{ id: 'a', text: 'Cooperation despite some differences' }, { id: 'b', text: 'Complete uniformity' }, { id: 'c', text: 'Erasure of traditions' }, { id: 'd', text: 'Avoidance of hard issues' }], correctIds: ['a'], explanation: 'Dialogue can support cooperation even when participants retain important differences.' }),
          ]),
          L('if-eth-l5', 'Case-Based Ethical Reasoning', [
            txt('Case-based reasoning helps learners apply ethical principles to real scenarios. In interfaith contexts, cases should be analyzed with attention to stakeholders, values, consequences, and cultural/religious perspectives.'),
            h2('Reasoning carefully'),
            txt('A good case analysis names assumptions, considers multiple perspectives, and proposes responses that respect dignity and justice.'),
            take('Case-based reasoning supports practical, respectful ethical decision-making in plural contexts.'),
            note('tip', 'Ask: whose voices are missing from this case, and how would including them change the analysis?'),
            q({ id: 'if-eth-q5', type: 'multi', question: 'Which elements strengthen case-based ethical reasoning? Select all that apply.', options: [{ id: 'a', text: 'Identifying stakeholders' }, { id: 'b', text: 'Considering multiple perspectives' }, { id: 'c', text: 'Ignoring cultural context' }, { id: 'd', text: 'Naming assumptions' }], correctIds: ['a', 'b', 'd'], explanation: 'Strong case reasoning considers stakeholders, perspectives, and assumptions.' }),
          ]),
          L('if-eth-l6', 'Building Ethical Interfaith Leadership', [
            txt('Interfaith ethical leadership requires humility, accountability, and commitment to justice. Leaders should model respectful language, create inclusive processes, and address harm when it occurs.'),
            h2('Leadership in practice'),
            txt('Sustained ethical leadership builds trust over time. It combines knowledge of traditions with skills in dialogue, facilitation, and community collaboration.'),
            take('Ethical interfaith leadership combines humility, justice, and practical skills for inclusive cooperation.'),
            q({ id: 'if-eth-q6', type: 'single', question: 'Which quality is essential for interfaith ethical leadership?', options: [{ id: 'a', text: 'Humility and accountability' }, { id: 'b', text: 'Stereotyping' }, { id: 'c', text: 'Excluding voices' }, { id: 'd', text: 'Refusing reflection' }], correctIds: ['a'], explanation: 'Humility and accountability support trustworthy and inclusive interfaith leadership.' }),
          ]),
        ]
      }
    ]
  }
]

async function upsertCourse(sb, course, actorId) {
  const slug = slugify(course.slug || course.title)
  const base = {
    external_id: course.id,
    slug,
    title: course.title,
    subtitle: course.subtitle ?? null,
    description: course.description ?? null,
    category: course.category ?? null,
    level: course.level ?? null,
    price_ngn: Math.max(0, Math.round(Number(course.priceNGN) || 0)),
    instructor: course.instructor ?? null,
    tags: Array.isArray(course.tags) ? course.tags : [],
    outcomes: Array.isArray(course.outcomes) ? course.outcomes : [],
    status: course.isPublished === false ? 'draft' : 'published',
    is_published: course.isPublished !== false,
    popularity: Number.isFinite(course.popularity) ? Math.round(course.popularity) : 0,
    voice_enabled: course.voice_enabled !== false,
    certificate_enabled: course.certificateEnabled === true,
    certificate_pass_mark: Math.min(100, Math.max(0, Number(course.certificatePassMark ?? 80) || 80)),
    credential_type: course.credentialType === 'diploma' ? 'diploma' : 'certificate',
    updated_by: actorId,
  }

  let existing = null
  {
    const { data } = await sb.from('courses').select('id,external_id,slug,version').eq('external_id', course.id).maybeSingle()
    if (data) existing = data
  }
  if (!existing) {
    const { data } = await sb.from('courses').select('id,external_id,slug,version').eq('slug', slug).maybeSingle()
    if (data) existing = data
  }

  let courseId
  if (existing) {
    const { data, error } = await sb.from('courses').update(base).eq('id', existing.id).select('id').single()
    if (error) throw error
    courseId = data.id
  } else {
    const { data, error } = await sb.from('courses').insert(base).select('id').single()
    if (error) throw error
    courseId = data.id
  }

  const { data: existingChapters, error: chErr } = await sb.from('chapters').select('id,external_id').eq('course_id', courseId)
  if (chErr) throw chErr
  const { data: existingLessons, error: lErr } = await sb.from('lessons').select('id,external_id').eq('course_id', courseId)
  if (lErr) throw lErr

  const payloadChapters = Array.isArray(course.chapters) ? course.chapters : []
  const payloadChapterIds = new Set(payloadChapters.map(c => c.id))
  const payloadLessonIds = new Set(payloadChapters.flatMap(c => (c.lessons || []).map(l => l.id)))

  const lessonsToDelete = (existingLessons || []).filter(l => !payloadLessonIds.has(l.external_id || l.id))
  if (lessonsToDelete.length) {
    const { error } = await sb.from('lessons').delete().in('id', lessonsToDelete.map(l => l.id))
    if (error) throw error
  }
  const chaptersToDelete = (existingChapters || []).filter(c => !payloadChapterIds.has(c.external_id || c.id))
  if (chaptersToDelete.length) {
    const { error } = await sb.from('chapters').delete().in('id', chaptersToDelete.map(c => c.id))
    if (error) throw error
  }

  for (let i = 0; i < payloadChapters.length; i++) {
    const ch = payloadChapters[i]
    const existingCh = (existingChapters || []).find(e => (e.external_id || e.id) === ch.id)
    let chapterId
    if (existingCh) {
      const { data, error } = await sb.from('chapters').update({ title: ch.title, position: i, updated_by: actorId }).eq('id', existingCh.id).select('id').single()
      if (error) throw error
      chapterId = data.id
    } else {
      const { data, error } = await sb.from('chapters').insert({ course_id: courseId, external_id: ch.id, title: ch.title, position: i, updated_by: actorId }).select('id').single()
      if (error) throw error
      chapterId = data.id
    }
    const lessons = Array.isArray(ch.lessons) ? ch.lessons : []
    const { data: refreshedLessons } = await sb.from('lessons').select('id,external_id').eq('course_id', courseId)
    for (let j = 0; j < lessons.length; j++) {
      const l = lessons[j]
      const existingL = (refreshedLessons || []).find(e => (e.external_id || e.id) === l.id)
      const row = {
        course_id: courseId,
        chapter_id: chapterId,
        external_id: l.id,
        title: l.title,
        is_preview: !!l.isPreview,
        blocks: Array.isArray(l.blocks) ? l.blocks : [],
        position: j,
        updated_by: actorId,
      }
      if (existingL) {
        const { error } = await sb.from('lessons').update(row).eq('id', existingL.id)
        if (error) throw error
      } else {
        const { error } = await sb.from('lessons').insert(row)
        if (error) throw error
      }
    }
  }
  return { slug, external_id: course.id }
}

async function main() {
  const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: signIn, error: signInErr } = await sb.auth.signInWithPassword({ email: editorEmail, password: editorPassword })
  if (signInErr) { console.error('Sign-in failed:', signInErr.message); process.exit(1) }
  const actorId = signIn.user?.id || null
  const results = []
  for (const course of courses) {
    const r = await upsertCourse(sb, course, actorId)
    results.push(r)
    console.log(`SEEDED ${r.external_id} (${r.slug})`)
  }
  console.log(`DONE count=${results.length}`)
}

main().catch((e) => { console.error(e?.stack || e?.message || e); process.exit(1) })
