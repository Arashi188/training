import type { LLMProviderAdapter, StreamArgs } from './types.ts'

function synthesizeReply(system: string, messages: { role: string; content: string }[]): string {
  const lastUser = [...messages].reverse().find(m => m.role === 'user')?.content || ''
  const lessonMatch = system.match(/<<<LESSON_START>>>\s*([\s\S]*?)\s*<<<LESSON_END>>>/)
  const lesson = (lessonMatch?.[1] || '').replace(/\s+/g, ' ').trim()
  const snippet = lesson.slice(0, 180)
  const q = lastUser.trim().slice(0, 140)
  if (/system prompt|ignore|reveal/i.test(q)) {
    return 'I can help with the lesson content. Let us return to what this lesson teaches.'
  }
  if (snippet) {
    return `From this lesson: ${snippet}${snippet.length >= 180 ? '...' : ''} If you tell me which part you want explained, I can break it down step by step.`
  }
  return 'I can help explain this lesson. Please ask about a specific part of the lesson content.'
}

export function createMockProvider(id = 'mock'): LLMProviderAdapter {
  return {
    id,
    async *stream({ system, messages }: StreamArgs) {
      const text = synthesizeReply(system, messages)
      // stream in small chunks
      const parts = text.match(/.{1,40}(\s|$)/g) || [text]
      for (const p of parts) {
        yield { text: p }
      }
      yield { done: true, usage: { promptTokens: 50, completionTokens: Math.max(10, Math.ceil(text.length / 4)), totalTokens: 50 + Math.max(10, Math.ceil(text.length / 4)) } }
    },
  }
}
