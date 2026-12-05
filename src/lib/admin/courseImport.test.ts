import { describe, expect, it } from 'vitest'
import { buildCourseFromImport, duplicateCourseDraft, generateStarterQuizBlocks, splitIntoSections } from './courseImport'

describe('courseImport', () => {
  it('splits text into sections from headings', () => {
    const sections = splitIntoSections('# Intro\nWelcome to interfaith dialogue.\n\n## Module 2\nMore text here.')
    expect(sections.length).toBeGreaterThanOrEqual(2)
    expect(sections[0].title.toLowerCase()).toContain('intro')
  })

  it('builds a draft course with modules, lessons, takeaways and quizzes', () => {
    const draft = buildCourseFromImport({
      title: 'Interfaith Dialogue',
      tradition: 'Comparative Interfaith Ethics',
      credentialType: 'diploma',
      level: 'Beginner',
      studyPathway: 'Comparative Interfaith Ethics',
      text: `Module 1: Foundations\nInterfaith dialogue begins with listening and respect. Communities bring distinct histories and practices.\n\nModule 2: Shared Values\nMany traditions affirm dignity and compassion. Learners should compare carefully without sectarian bias.\n\nModule 3: Practice\nDialogue requires humility and clear communication. Shared projects can build trust across communities.`,
    })
    expect(draft.isPublished).toBe(false)
    expect(draft.certificateEnabled).toBe(true)
    expect(draft.certificatePassMark).toBe(80)
    expect(draft.credentialType).toBe('diploma')
    expect(draft.chapters.length).toBeGreaterThan(0)
    const firstLesson = draft.chapters[0].lessons[0]
    expect(firstLesson.blocks.some(b => b.type === 'takeaway')).toBe(true)
    expect(firstLesson.blocks.some(b => b.type === 'quiz')).toBe(true)
    expect(draft.outcomes.length).toBeGreaterThanOrEqual(3)
  })

  it('generates starter quiz blocks with 4 options and a correct answer', () => {
    const blocks = generateStarterQuizBlocks('Respectful Dialogue', 'Respectful dialogue requires listening carefully. It also requires understanding context. Communities can cooperate without erasing differences.', 3)
    expect(blocks.length).toBe(3)
    const quiz = (blocks[0] as any).quiz
    expect(quiz.options).toHaveLength(4)
    expect(quiz.correctIds.length).toBe(1)
    expect(quiz.explanation.length).toBeGreaterThan(10)
  })

  it('duplicates a course into a new unpublished draft with new ids', () => {
    const draft = buildCourseFromImport({
      title: 'Original',
      tradition: 'Christianity',
      credentialType: 'certificate',
      text: 'Module 1: Intro\nChristianity has diverse traditions and histories. Learners should study context carefully.'
    })
    const copy = duplicateCourseDraft(draft as any)
    expect(copy.id).not.toBe(draft.id)
    expect(copy.title).toContain('(Copy)')
    expect(copy.isPublished).toBe(false)
    expect(copy.chapters[0].id).not.toBe(draft.chapters[0].id)
    expect(copy.chapters[0].lessons[0].id).not.toBe(draft.chapters[0].lessons[0].id)
  })
})
