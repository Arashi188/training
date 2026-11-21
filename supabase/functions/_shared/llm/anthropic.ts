import type { ChatMessage, LLMProviderAdapter, StreamArgs } from './types.ts'

function toAnthropicMessages(messages: ChatMessage[]) {
  // Anthropic expects alternating user/assistant; merge consecutive same-role conservatively.
  const out: { role: 'user' | 'assistant'; content: string }[] = []
  for (const m of messages) {
    const role = m.role === 'assistant' ? 'assistant' : 'user'
    const last = out[out.length - 1]
    if (last && last.role === role) last.content += '\n' + m.content
    else out.push({ role, content: m.content })
  }
  if (!out.length || out[0].role !== 'user') out.unshift({ role: 'user', content: 'Hello' })
  return out
}

export function createAnthropicProvider(opts: { id: string; baseUrl?: string | null; model: string; apiKey?: string | null }): LLMProviderAdapter {
  return {
    id: opts.id,
    async *stream({ system, messages, maxTokens, temperature, signal }: StreamArgs) {
      const base = (opts.baseUrl || 'https://api.anthropic.com').replace(/\/+$/, '')
      const url = `${base}/v1/messages`
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-api-key': opts.apiKey || '',
        'anthropic-version': '2023-06-01',
      }
      const body = JSON.stringify({
        model: opts.model,
        system,
        messages: toAnthropicMessages(messages),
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
          let event = ''
          let data = ''
          for (const line of rawEvent.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim()
            if (line.startsWith('data:')) data += line.slice(5).trim()
          }
          if (!data) continue
          try {
            const json = JSON.parse(data)
            if (event === 'content_block_delta') {
              const t = json?.delta?.text
              if (t) yield { text: t }
            } else if (event === 'message_start') {
              promptTokens = json?.message?.usage?.input_tokens ?? promptTokens
            } else if (event === 'message_delta') {
              completionTokens = json?.usage?.output_tokens ?? completionTokens
            } else if (event === 'message_stop') {
              yield { done: true, usage: { promptTokens, completionTokens, totalTokens: (promptTokens || 0) + (completionTokens || 0) } }
              return
            }
          } catch { /* ignore */ }
        }
      }
      yield { done: true, usage: { promptTokens, completionTokens, totalTokens: (promptTokens || 0) + (completionTokens || 0) } }
    },
  }
}
