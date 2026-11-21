import { describe, expect, it } from 'vitest'
import { createSentenceChunker } from './sentenceChunker'

describe('sentenceChunker', () => {
  it('emits complete sentences and flushes tail', () => {
    const c = createSentenceChunker()
    expect(c.push('Hello there. How are')).toEqual(['Hello there.'])
    expect(c.push(' you?')).toEqual([])
    expect(c.flush()).toEqual(['How are you?'])
  })

  it('handles streamed chunks across boundaries', () => {
    const c = createSentenceChunker()
    const out: string[] = []
    for (const d of ['First sen', 'tence. Second ', 'sentence! Third?']) out.push(...c.push(d))
    out.push(...c.flush())
    expect(out).toEqual(['First sentence.', 'Second sentence!', 'Third?'])
  })

  it('does not split obvious decimals/abbreviations aggressively', () => {
    const c = createSentenceChunker()
    const out = [...c.push('Dr. Smith gave 3.14 as pi. Next sentence.'), ...c.flush()]
    expect(out.length).toBe(2)
    expect(out[0]).toContain('3.14')
    expect(out[1]).toBe('Next sentence.')
  })

  it('flush emits remaining text without punctuation', () => {
    const c = createSentenceChunker()
    expect(c.push('Partial reply')).toEqual([])
    expect(c.flush()).toEqual(['Partial reply'])
  })
})
