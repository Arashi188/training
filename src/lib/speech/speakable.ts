import { mergePronunciations, type PronunciationMap } from './pronunciationDictionary'

export type SpeakableOptions = {
  /** Pronunciation overrides (term -> phonetic respelling), typically from DB. */
  pronunciations?: PronunciationMap | null
}

/** Strip simple HTML tags. */
export function stripHtml(input: string): string {
  return input.replace(/<[^>]+>/g, ' ')
}

/** Strip common markdown constructs while keeping readable text. */
export function stripMarkdown(input: string): string {
  let s = input
  // links [text](url) -> text
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
  // images ![alt](url) -> alt
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '$1')
  // bold/italic markers
  s = s.replace(/(\*\*|__)(.*?)\1/g, '$2')
  s = s.replace(/(\*|_)(.*?)\1/g, '$2')
  // inline code
  s = s.replace(/`([^`]+)`/g, '$1')
  // headings markers
  s = s.replace(/^#{1,6}\s+/gm, '')
  // blockquotes
  s = s.replace(/^>\s?/gm, '')
  // horizontal rules
  s = s.replace(/^(-{3,}|\*{3,}|_{3,})$/gm, ' ')
  return s
}

/**
 * Replace fenced code blocks with a spoken placeholder. Captions/labels adjacent
 * to code are preserved in surrounding text; this focuses on the block itself.
 */
export function replaceCodeBlocks(input: string): string {
  // fenced ```lang ... ``` or ~~~
  return input.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' a code example follows. ')
}

function numberToWords(n: number): string {
  if (!Number.isFinite(n)) return String(n)
  const small = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen']
  const tens = ['', '', 'twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
  const underThousand = (x: number): string => {
    if (x === 0) return 'zero'
    let out = ''
    const h = Math.floor(x / 100)
    const r = x % 100
    if (h) out += small[h] + ' hundred' + (r ? ' and ' : '')
    if (r) {
      if (r < 20) out += small[r]
      else {
        out += tens[Math.floor(r / 10)]
        if (r % 10) out += ' ' + small[r % 10]
      }
    }
    return out
  }
  if (n === 0) return 'zero'
  if (n < 0) return 'minus ' + numberToWords(Math.abs(n))
  if (n < 1000) return underThousand(n)
  const scales: [number, string][] = [
    [1_000_000_000, 'billion'],
    [1_000_000, 'million'],
    [1_000, 'thousand'],
  ]
  for (const [val, name] of scales) {
    if (n >= val) {
      const head = Math.floor(n / val)
      const rest = n % val
      return numberToWords(head) + ' ' + name + (rest ? (rest < 100 ? ' and ' : ' ') + numberToWords(rest) : '')
    }
  }
  return String(n)
}

/** ₦12,000 -> "twelve thousand naira" */
export function normalizeNaira(input: string): string {
  return input.replace(/₦\s*([0-9][0-9,]*(?:\.[0-9]+)?)/g, (_m, num: string) => {
    const cleaned = num.replace(/,/g, '')
    const n = Number(cleaned)
    if (!Number.isFinite(n)) return `${num} naira`
    if (cleaned.includes('.')) {
      const [intPart, decPart] = cleaned.split('.')
      const intN = Number(intPart)
      const words = Number.isFinite(intN) ? numberToWords(intN) : intPart
      const decWords = decPart.split('').map(d => numberToWords(Number(d))).join(' ')
      return `${words} point ${decWords} naira`
    }
    return `${numberToWords(n)} naira`
  })
}

/** "John 3:16" -> "John chapter 3, verse 16" (supports ranges like 3:16-17). */
export function normalizeScriptureRefs(input: string): string {
  const books = '(?:[1-3]\\s*)?(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song(?:\\s+of\\s+(?:Songs|Solomon))?|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)'
  const re = new RegExp(`\\b(${books})\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?\\b`, 'gi')
  return input.replace(re, (_m, book: string, ch: string, v1: string, v2?: string) => {
    const b = String(book).replace(/\s+/g, ' ').trim()
    if (v2) return `${b} chapter ${ch}, verses ${v1} to ${v2}`
    return `${b} chapter ${ch}, verse ${v1}`
  })
}

/** "BTH 101" -> "B T H one oh one" (2-5 letters + number). */
export function normalizeUnitCodes(input: string): string {
  return input.replace(/\b([A-Z]{2,5})\s*([0-9]{2,4}[A-Z]?)\b/g, (_m, letters: string, num: string) => {
    const spelledLetters = letters.split('').join(' ')
    const spelledNum = num.split('').map((ch) => {
      if (/[0-9]/.test(ch)) return numberToWords(Number(ch))
      return ch
    }).join(' ')
    return `${spelledLetters} ${spelledNum}`
  })
}

const ABBREV: Array<[RegExp, string]> = [
  [/\be\.g\./gi, 'for example'],
  [/\bi\.e\./gi, 'that is'],
  [/\betc\./gi, 'and so on'],
  [/\bvs\./gi, 'versus'],
  [/\bDr\./g, 'Doctor'],
  [/\bMr\./g, 'Mister'],
  [/\bMrs\./g, 'Missus'],
  [/\bMs\./g, 'Miss'],
  [/\bProf\./g, 'Professor'],
  [/\bRev\./g, 'Reverend'],
  [/\bSt\./g, 'Saint'],
  [/\bNo\./g, 'number'],
  [/\bapprox\./gi, 'approximately'],
  [/\bch\./gi, 'chapter'],
  [/\bchs\./gi, 'chapters'],
  [/\bv\./g, 'verse'],
  [/\bvv\./g, 'verses'],
  [/\bNT\b/g, 'New Testament'],
  [/\bOT\b/g, 'Old Testament'],
  [/\bATR\b/g, 'African Traditional Religion'],
]

export function expandAbbreviations(input: string): string {
  let s = input
  for (const [re, rep] of ABBREV) s = s.replace(re, rep)
  return s
}

export function applyPronunciations(input: string, pronunciations?: PronunciationMap | null): string {
  const map = mergePronunciations(pronunciations)
  let s = input
  // Longer terms first to avoid partial overlaps.
  const terms = Object.keys(map).sort((a, b) => b.length - a.length)
  for (const term of terms) {
    const phon = map[term]
    if (!phon) continue
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`\\b${escaped}\\b`, 'g')
    s = s.replace(re, phon)
  }
  return s
}

/** Normalize whitespace for speech. */
export function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim()
}

/**
 * Convert text/markdown/html-like lesson content into speakable plain text.
 * Order matters: strip blocks/markup, then domain normalizations, then pronunciations.
 */
export function toSpeakableText(input: string, opts: SpeakableOptions = {}): string {
  if (!input) return ''
  let s = String(input)
  s = s.replace(/\r\n?/g, '\n')
  s = replaceCodeBlocks(s)
  s = stripHtml(s)
  s = stripMarkdown(s)
  s = normalizeScriptureRefs(s)
  s = normalizeNaira(s)
  s = normalizeUnitCodes(s)
  s = expandAbbreviations(s)
  s = applyPronunciations(s, opts.pronunciations)
  s = normalizeWhitespace(s)
  return s
}

/**
 * Split speakable text into sentence-like segments for TTS and highlighting.
 * Uses Intl.Segmenter when available, with a regex fallback.
 */
export function segmentSentences(text: string, locale = 'en'): string[] {
  const s = normalizeWhitespace(text)
  if (!s) return []
  try {
    const Seg = (Intl as any).Segmenter
    if (typeof Seg === 'function') {
      const seg = new Seg(locale, { granularity: 'sentence' })
      const out: string[] = []
      for (const part of seg.segment(s) as Iterable<{ segment: string }>) {
        const segText = normalizeWhitespace(part.segment)
        if (segText) out.push(segText)
      }
      if (out.length) return out
    }
  } catch {
    // fall through
  }
  // Fallback: split on sentence-ending punctuation followed by space/end.
  const parts = s.match(/[^.!?]+[.!?]+(?:["')\]]+)?|[^.!?]+$/g) || [s]
  return parts.map(p => normalizeWhitespace(p)).filter(Boolean)
}
