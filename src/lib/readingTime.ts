import type { Block, Chapter, Course, Lesson } from '../types'

function textOfBlock(b: Block): string {
  switch (b.type) {
    case 'heading':
    case 'paragraph':
    case 'takeaway':
      return b.text
    case 'note':
      return `${b.title ?? ''} ${b.text}`
    case 'list':
      return b.items.join(' ')
    case 'code':
      return b.code.split(/\s+/).slice(0, Math.ceil(b.code.split(/\s+/).length * 0.4)).join(' ')
    case 'quiz':
      return [b.quiz.question, ...b.quiz.options.map(o => o.text), b.quiz.explanation].join(' ')
    case 'diagram':
      return [b.caption, b.alt, ...(b.items || []).flatMap(i => [i.label, i.text || ''])].join(' ')
    default:
      return ''
  }
}

export function wordCountLesson(lesson: Lesson) {
  const text = lesson.blocks.map(textOfBlock).join(' ')
  return text.trim().split(/\s+/).filter(Boolean).length
}

export function lessonMinutes(lesson: Lesson) {
  return Math.max(1, Math.ceil(wordCountLesson(lesson) / 200))
}

export function chapterMinutes(ch: Chapter) {
  return ch.lessons.reduce((s, l) => s + lessonMinutes(l), 0)
}

export function courseMinutes(course: Course) {
  return course.chapters.reduce((s, c) => s + chapterMinutes(c), 0)
}

export function courseLessonCount(course: Course) {
  return course.chapters.reduce((s, c) => s + c.lessons.length, 0)
}
