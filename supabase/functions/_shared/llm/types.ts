export type ChatRole = 'system' | 'user' | 'assistant'

export type ChatMessage = {
  role: ChatRole
  content: string
}

export type StreamChunk = {
  text?: string
  done?: boolean
  usage?: {
    promptTokens?: number
    completionTokens?: number
    totalTokens?: number
  }
  raw?: unknown
}

export type StreamArgs = {
  system: string
  messages: ChatMessage[]
  maxTokens: number
  temperature: number
  signal?: AbortSignal
}

export interface LLMProviderAdapter {
  id: string
  stream(args: StreamArgs): AsyncGenerator<StreamChunk>
}

export type ProviderRow = {
  id: string
  label: string
  adapter: 'openai-compatible' | 'gemini' | 'anthropic' | 'mock' | string
  base_url: string | null
  model: string
  secret_name: string | null
  enabled: boolean
  approved_at: string | null
  priority_text: number
  priority_voice: number
  rpm_limit: number | null
  rpd_limit: number | null
  tpm_limit: number | null
  max_context_tokens: number
  trains_on_data: boolean
  notes: string | null
}

export type ProviderStateRow = {
  provider_id: string
  cooldown_until: string | null
  minute_window_start: string | null
  minute_count: number
  day_window_start: string | null
  day_count: number
  minute_token_count: number
  last_error: string | null
  last_success_at: string | null
  consecutive_failures: number
  updated_at: string
}
