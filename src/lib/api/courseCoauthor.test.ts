import { describe, expect, it } from 'vitest'
import {
  coauthorBiasCheck,
  coauthorDraftLesson,
  coauthorGenerateOutline,
  coauthorGenerateQuiz,
} from './courseCoauthor'

describe('courseCoauthor API (template fallback when Supabase unconfigured)', () => {
  it('returns template_fallback responses without client API keys', async () => {
    const outline = await coauthorGenerateOutline({
      topic: 'Interfaith Peacebuilding',
      traditions: 'Christianity and Islam',
      level: 'Beginner',
      credentialType: 'certificate',
    })
    expect(outline.source).toBe('template_fallback')
    expect(outline.data.modules.length).toBeGreaterThanOrEqual(2)

    const lesson = await coauthorDraftLesson({
      courseTitle: outline.data.title,
      category: outline.data.category,
      level: outline.data.level,
      moduleTitle: outline.data.modules[0].title,
      lessonTitle: outline.data.modules[0].lessons[0].title,
    })
    expect(lesson.source).toBe('template_fallback')
    expect(lesson.data.blocks.some(b => b.type === 'diagram')).toBe(true)

    const quiz = await coauthorGenerateQuiz({
      courseTitle: outline.data.title,
      lessonTitle: outline.data.modules[0].lessons[0].title,
      lessonText: 'Careful contextual reading helps learners understand diverse religious traditions accurately.',
      count: 4,
    })
    expect(quiz.source).toBe('template_fallback')
    expect(quiz.data.questions).toHaveLength(4)

    const bias = await coauthorBiasCheck({
      lessonTitle: 'Test Lesson',
      lessonText: 'Short draft.',
    })
    expect(bias.source).toBe('template_fallback')
    expect(bias.data.status).toBe('needs_review')
  })
})
