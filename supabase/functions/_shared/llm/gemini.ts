import type { ChatMessage, LLMProviderAdapter, StreamArgs, StreamChunk } from './types.ts'

function toGeminiContents(system: string, messages: ChatMessage[]) {
  // Gemini generateContent expects contents with role user/model; include system as a leading user instruction.
  const contents: any[] = []
  if (system) contents.push({ role: 'user', parts: [{ text: `System instructions:\n${system}` }] })
  for (const m of messages) {
    contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })
  }
  return contents
}

export function createGeminiProvider(opts: { id: string; baseUrl?: string | null; model: string; apiKey?: string | null }): LLMProviderAdapter {
  return {
    id: opts.id,
    async *stream({ system, messages, maxTokens, temperature, signal }: StreamArgs) {
      const base = (opts.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '')
      const url = `${base}/v1beta/models/${encodeURIComponent(opts.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(opts.apiKey || '')}`
      const body = JSON.stringify({
        contents: toGeminiContents(system, messages),
        generationConfig: { maxOutputTokens: maxTokens, temperature },
      })
      const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal })
      if (!resp.ok) {
        const text = await resp.text().catch(() => '')
        const err: any = new Error(`provider_error_${resp.status}`)
        err.status = resp.status
        err.body = text
        err.retryAfter = resp.headers.get('retry-after')
        throw err
      }
      if (!resp.body) { yield { done: true }; return }
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      let promptTokens: number | undefined
      let completionTokens: number | undefined
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        let idx: number
        while ((idx = buf.indexOf('\n\n')) !== -1) {
          const rawEvent = buf.slice(0, idx)
          buf = buf.slice(idx + 2)
          for (const line of rawEvent.split('\n')) {
            if (!line.startsWith('data:')) continue
            const data = line.slice(5).trim()
            if (!data) continue
            try {
              const json = JSON.parse(data)
              const parts = json?.candidates?.[0]?.content?.parts || []
              for (const p of parts) if (p?.text) yield { text: p.text }
              const um = json?.usageMetadata
              if (um) {
                promptTokens = um.promptTokenCount ?? promptTokens
                completionTokens = um.candidatesTokenCount ?? completionTokens
              }
            } catch { /* ignore */ }
          }
        }
      }
      yield { done: true, usage: { promptTokens, completionTokens, totalTokens: (promptTokens || 0) + (completionTokens || 0) } }
    },
  }
}
