import type { Block, Lesson } from '../../types'
import { segmentSentences, toSpeakableText } from './speakable'
import type { PronunciationMap } from './pronunciationDictionary'

export type SpeechItemKind = 'text' | 'quiz'

export type SpeechItem = {
  id: string
  kind: SpeechItemKind
  blockIndex: number
  sentenceIndex: number
  /** Speakable text for TTS. For quizzes this includes question+options only. */
  text: string
  /** Display sentence text (for text blocks). */
  display?: string
  quizId?: string
}

export type BlockSpeech = {
  blockIndex: number
  kind: 'text' | 'quiz' | 'skip'
  sentences: { id: string; display: string; speak: string }[]
  quiz?: { quizId: string; speak: string }
  codeCaption?: string
}

function blockText(block: Block): string {
  switch (block.type) {
    case 'heading': return block.text || ''
    case 'paragraph': return block.text || ''
    case 'takeaway': return `Key takeaway. ${block.text || ''}`
    case 'note': return `${block.title || (block.variant === 'warning' ? 'Warning' : block.variant === 'tip' ? 'Tip' : 'Info')}. ${block.text || ''}`
    case 'list': return (block.items || []).map(it => `- ${it}`).join('\n')
    case 'quiz': {
      const opts = block.quiz.options.map((o, i) => `Option ${i + 1}: ${o.text}`).join('. ')
      return `Knowledge check. ${block.quiz.question}. ${opts}.`
    }
    case 'code': return 'a code example follows.'
    case 'diagram': {
      const template = block.template ? `${block.template.replace('-', ' ')} diagram. ` : 'Diagram. '
      const parts = (block.items || []).map(i => `${i.label}${i.text ? `: ${i.text}` : ''}`).join('. ')
      return `${template}${block.caption || ''}. ${block.alt || ''}. ${parts}`.trim()
    }
    case 'divider': return ''
    default: return ''
  }
}

export function buildLessonSpeech(lesson: Lesson, pronunciations?: PronunciationMap | null): { items: SpeechItem[]; byBlock: BlockSpeech[] } {
  const items: SpeechItem[] = []
  const byBlock: BlockSpeech[] = []
  lesson.blocks.forEach((block, blockIndex) => {
    if (block.type === 'divider') {
      byBlock.push({ blockIndex, kind: 'skip', sentences: [] })
      return
    }
    if (block.type === 'code') {
      const caption = block.filename ? `Code example: ${block.filename}.` : 'A code example follows.'
      const speak = toSpeakableText(caption, { pronunciations })
      const id = `b${blockIndex}-s0`
      byBlock.push({ blockIndex, kind: 'text', sentences: speak ? [{ id, display: caption, speak }] : [], codeCaption: caption })
      if (speak) items.push({ id, kind: 'text', blockIndex, sentenceIndex: 0, text: speak, display: caption })
      return
    }
    if (block.type === 'quiz') {
      const speak = toSpeakableText(blockText(block), { pronunciations })
      const id = `b${blockIndex}-q`
      byBlock.push({ blockIndex, kind: 'quiz', sentences: [], quiz: { quizId: block.quiz.id, speak } })
      if (speak) items.push({ id, kind: 'quiz', blockIndex, sentenceIndex: 0, text: speak, quizId: block.quiz.id })
      return
    }
    // text-like blocks: segment into sentences for highlighting/speech
    const raw = blockText(block)
    const speakable = toSpeakableText(raw, { pronunciations })
    const segs = segmentSentences(speakable)
    const sentences = segs.map((s, i) => ({ id: `b${blockIndex}-s${i}`, display: s, speak: s }))
    byBlock.push({ blockIndex, kind: 'text', sentences })
    sentences.forEach((s, i) => items.push({ id: s.id, kind: 'text', blockIndex, sentenceIndex: i, text: s.speak, display: s.display }))
  })
  return { items, byBlock }
}

export function speakableForQuizPrompt(): string {
  return 'Continue listening'
}
