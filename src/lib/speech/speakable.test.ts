import { describe, expect, it } from 'vitest'
import {
  applyPronunciations,
  expandAbbreviations,
  normalizeNaira,
  normalizeScriptureRefs,
  normalizeUnitCodes,
  replaceCodeBlocks,
  segmentSentences,
  stripHtml,
  stripMarkdown,
  toSpeakableText,
} from './speakable'

describe('speakable normaliser', () => {
  it('strips markdown and html', () => {
    expect(stripMarkdown('**Bold** and *italic* and [link](https://x.test)')).toBe('Bold and italic and link')
    expect(stripHtml('<p>Hello <strong>world</strong></p>')).toBe(' Hello  world  ')
  })

  it('replaces code blocks with a spoken placeholder', () => {
    const out = replaceCodeBlocks('Before\n```js\nconst x = 1\n```\nAfter')
    expect(out).toContain('a code example follows')
    expect(out).not.toContain('const x')
  })

  it('normalizes scripture references', () => {
    expect(normalizeScriptureRefs('Read John 3:16 today')).toContain('John chapter 3, verse 16')
    expect(normalizeScriptureRefs('Psalm 23:1-3')).toContain('Psalm chapter 23, verses 1 to 3')
  })

  it('normalizes unit codes', () => {
    expect(normalizeUnitCodes('BTH 101 is core')).toContain('B T H one zero one')
    expect(normalizeUnitCodes('ADT 201')).toContain('A D T two zero one')
  })

  it('normalizes naira amounts', () => {
    expect(normalizeNaira('Fee is ₦12,000 only')).toBe('Fee is twelve thousand naira only')
    expect(normalizeNaira('₦500')).toBe('five hundred naira')
  })

  it('expands common abbreviations', () => {
    expect(expandAbbreviations('e.g. this, i.e. that, etc.')).toContain('for example')
    expect(expandAbbreviations('Rev. Dr. Smith')).toContain('Reverend')
    expect(expandAbbreviations('NT and OT context')).toContain('New Testament')
  })

  it('applies pronunciation dictionary and overrides', () => {
    const base = applyPronunciations('Study Torah and Agape')
    expect(base).toContain('TOH-rah')
    expect(base).toContain('ah-GAH-pay')
    const overridden = applyPronunciations('Torah', { Torah: 'TOH-ruh' })
    expect(overridden).toBe('TOH-ruh')
  })

  it('produces speakable text end-to-end', () => {
    const text = '## Intro\nRead John 3:16 in **BTH 101**. Fee ₦1,000 e.g. now.\n```ts\nx()\n```\nTorah matters.'
    const out = toSpeakableText(text)
    expect(out).toContain('John chapter 3, verse 16')
    expect(out).toContain('B T H one zero one')
    expect(out).toContain('one thousand naira')
    expect(out).toContain('for example')
    expect(out).toContain('a code example follows')
    expect(out).not.toContain('```')
    expect(out).not.toContain('##')
    expect(out).toContain('TOH-rah')
  })

  it('segments sentences', () => {
    const parts = segmentSentences('Hello world. How are you? Fine!')
    expect(parts.length).toBeGreaterThanOrEqual(3)
    expect(parts[0]).toMatch(/Hello world\./)
  })
})
