import { describe, expect, it } from 'vitest'
import {
  generateTemplateLessonDraft,
  generateTemplateOutline,
  generateTemplateQuizQuestions,
  runTemplateBiasCheck,
} from './coauthorTemplates'

describe('AI Co-Author structured templates', () => {
  it('generates a multi-module course outline with outcomes and credential track', () => {
    const out = generateTemplateOutline({
      topic: 'Sacred Hospitality',
      traditions: 'Christianity, Islam, and African Traditional Religion',
      level: 'Intermediate',
      credentialType: 'diploma',
      moduleCount: 4,
    })
    expect(out.credentialType).toBe('diploma')
    expect(out.level).toBe('Intermediate')
    expect(out.outcomes.length).toBeGreaterThanOrEqual(4)
    expect(out.modules.length).toBe(4)
    expect(out.modules[0].lessons.length).toBeGreaterThanOrEqual(2)
    expect(out.slug).toMatch(/^[a-z0-9-]+$/)
  })

  it('drafts structured lesson blocks with diagram and takeaway', () => {
    const res = generateTemplateLessonDraft({
      courseTitle: 'Sacred Hospitality',
      category: 'Comparative Interfaith Ethics',
      level: 'Beginner',
      moduleTitle: 'Foundations',
      lessonTitle: 'Hospitality Across Traditions',
      diagramPreference: 'timeline',
    })
    const types = res.blocks.map(b => b.type)
    expect(types).toContain('heading')
    expect(types).toContain('paragraph')
    expect(types).toContain('diagram')
    expect(types).toContain('takeaway')
    const diag = res.blocks.find(b => b.type === 'diagram') as any
    expect(diag.template).toBe('timeline')
    expect(diag.alt.length).toBeGreaterThan(10)
  })

  it('generates 4-6 80%-aligned MCQs with 4 options and explanations', () => {
    const res = generateTemplateQuizQuestions({
      courseTitle: 'Sacred Hospitality',
      lessonTitle: 'Hospitality Across Traditions',
      lessonText: 'Non-confessional study examines how diverse communities practice hospitality with historical awareness and mutual respect.',
      outcomes: ['Compare hospitality ethics across plural communities'],
      count: 5,
    })
    expect(res.questions).toHaveLength(5)
    for (const q of res.questions) {
      expect(q.options).toHaveLength(4)
      expect([0, 1, 2, 3]).toContain(q.correctIndex)
      expect(q.explanation.length).toBeGreaterThan(10)
    }
  })

  it('flags sectarian bias and short drafts during tone check', () => {
    const biased = runTemplateBiasCheck({
      lessonTitle: 'Comparative Ethics',
      lessonText: 'This is the only true religion and others are pagan superstition.',
    })
    expect(biased.status).toBe('needs_review')
    expect(biased.issues.some(i => i.category === 'sectarian_bias')).toBe(true)

    const clean = runTemplateBiasCheck({
      lessonTitle: 'Comparative Ethics',
      lessonText:
        'In comparative interfaith ethics, scholars examine primary texts and community practices within their historical and linguistic settings. Recognizing internal diversity across regions and denominations prevents caricature while illuminating both shared civic commitments to human dignity and genuine doctrinal differences across traditions.',
    })
    expect(clean.status).toBe('pass')
    expect(clean.issues).toHaveLength(0)
  })
})
