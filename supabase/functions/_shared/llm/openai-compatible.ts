import type { ChatMessage, LLMProviderAdapter, StreamArgs, StreamChunk } from './types.ts'

function toOpenAIMessages(system: string, messages: ChatMessage[]) {
  return [{ role: 'system', content: system }, ...messages.map(m => ({ role: m.role, content: m.content }))]
}

async function* readSSE(resp: Response): AsyncGenerator<StreamChunk> {
  if (!resp.body) return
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
      const lines = rawEvent.split('\n').map(l => l.trimEnd())
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data) continue
        if (data === '[DONE]') {
          yield { done: true, usage: { promptTokens, completionTokens, totalTokens: (promptTokens || 0) + (completionTokens || 0) } }
          return
        }
        try {
          const json = JSON.parse(data)
          const delta = json?.choices?.[0]?.delta?.content ?? json?.choices?.[0]?.text ?? ''
          if (delta) yield { text: delta }
          const u = json?.usage
          if (u) {
            promptTokens = u.prompt_tokens ?? promptTokens
            completionTokens = u.completion_tokens ?? completionTokens
          }
          const finish = json?.choices?.[0]?.finish_reason
          if (finish) {
            yield { done: true, usage: { promptTokens, completionTokens, totalTokens: (promptTokens || 0) + (completionTokens || 0) } }
            return
          }
        } catch {
          // ignore malformed chunk
        }
      }
    }
  }
  yield { done: true, usage: { promptTokens, completionTokens, totalTokens: (promptTokens || 0) + (completionTokens || 0) } }
}

export function createOpenAICompatibleProvider(opts: {
  id: string
  baseUrl: string
  model: string
  apiKey?: string | null
  extraHeaders?: Record<string, string>
}): LLMProviderAdapter {
  return {
    id: opts.id,
    async *stream({ system, messages, maxTokens, temperature, signal }: StreamArgs) {
      const url = opts.baseUrl.replace(/\/+$/, '') + '/chat/completions'
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(opts.apiKey ? { Authorization: `Bearer ${opts.apiKey}` } : {}),
        ...(opts.extraHeaders || {}),
      }
      const body = JSON.stringify({
        model: opts.model,
        messages: toOpenAIMessages(system, messages),
        max_tokens: maxTokens,
        temperature,
        stream: true,
      })
      const resp = await fetch(url, { method: 'POST', headers, body, signal })
      if (!resp.ok) {
        const text = await resp.text().catch(() => '')
        const err: any = new Error(`provider_error_${resp.status}`)
        err.status = resp.status
        err.body = text
        err.retryAfter = resp.headers.get('retry-after')
        throw err
      }
      yield* readSSE(resp)
    },
  }
}
