export type SentenceChunker = {
  push: (delta: string) => string[]
  flush: () => string[]
}

/**
 * Buffers streaming text and emits speakable sentence chunks.
 * Keeps abbreviations/simple decimals from splitting too aggressively.
 */
export function createSentenceChunker(): SentenceChunker {
  let buf = ''

  const emit = (force = false): string[] => {
    const out: string[] = []
    // Split on sentence-ending punctuation followed by whitespace or end.
    // Keep it conservative to avoid breaking "e.g." / "Dr." / decimals badly.
    const re = /([^\s].*?(?:[.!?](?:["')\]]+)?))(?=\s+|$)/g
    let m: RegExpExecArray | null
    let lastIndex = 0
    let safeEnd = -1
    while ((m = re.exec(buf)) !== null) {
      const candidate = m[1]
      const end = m.index + candidate.length
      if (!isSafeBoundary(candidate)) continue
      // If not forcing, only emit when there's more text after boundary (ensures sentence completed)
      const rest = buf.slice(end)
      if (!force && !/\S/.test(rest)) continue
      out.push(candidate.trim())
      lastIndex = end
      safeEnd = end
    }
    if (safeEnd >= 0) buf = buf.slice(lastIndex)
    if (force) {
      const tail = buf.trim()
      buf = ''
      if (tail) out.push(tail)
    }
    return out.filter(Boolean)
  }

  return {
    push(delta: string) {
      if (!delta) return []
      buf += delta
      return emit(false)
    },
    flush() {
      return emit(true)
    },
  }
}

function isSafeBoundary(sentence: string): boolean {
  const s = sentence.trim()
  if (!/[.!?]["')\]]*$/.test(s)) return false
  // Avoid common abbreviations / initials.
  if (/\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|Fig)\.$/i.test(s)) return false
  // Avoid decimals/simple numeric dots: "3.14"
  if (/\d\.$/.test(s)) return false
  // Avoid single-letter initials at end
  if (/\b[A-Z]\.$/.test(s)) return false
  return true
}
