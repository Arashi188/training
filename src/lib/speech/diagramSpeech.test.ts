import { describe, expect, it } from 'vitest'
import { buildLessonSpeech } from './lessonSpeech'
import type { Lesson } from '../../types'

const lesson: Lesson = {
  id: 'l1', title: 'Lesson', isPreview: true,
  blocks: [{
    type: 'diagram', caption: 'Three stages of study', alt: 'A timeline showing read, check, reflect',
    template: 'timeline', items: [{ label: 'Read', text: 'Read the text' }, { label: 'Check', text: 'Answer questions' }],
  }],
}

describe('diagram speech', () => {
  it('speaks the caption, alt text and structured items', () => {
    const { items } = buildLessonSpeech(lesson)
    expect(items.length).toBeGreaterThan(0)
    const spoken = items.map(i => i.text).join(' ')
    expect(spoken).toContain('Three stages of study')
    expect(spoken).toContain('timeline')
    expect(spoken).toContain('A timeline showing read, check, reflect')
    expect(spoken).toContain('Read')
    expect(spoken).toContain('Answer questions')
  })
})
