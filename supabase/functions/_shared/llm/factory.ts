import { createAnthropicProvider } from './anthropic.ts'
import { createGeminiProvider } from './gemini.ts'
import { createMockProvider } from './mock.ts'
import { createOpenAICompatibleProvider } from './openai-compatible.ts'
import type { LLMProviderAdapter, ProviderRow } from './types.ts'

export function getSecretForProvider(provider: ProviderRow): string | undefined {
  if (!provider.secret_name) return undefined
  try {
    // Deno global in edge runtime
    const v = (globalThis as any).Deno?.env?.get?.(provider.secret_name)
    return typeof v === 'string' && v ? v : undefined
  } catch {
    return undefined
  }
}

export function createAdapter(provider: ProviderRow, apiKey?: string | null): LLMProviderAdapter {
  switch (provider.adapter) {
    case 'gemini':
      return createGeminiProvider({ id: provider.id, baseUrl: provider.base_url, model: provider.model, apiKey: apiKey ?? undefined })
    case 'anthropic':
      return createAnthropicProvider({ id: provider.id, baseUrl: provider.base_url, model: provider.model, apiKey: apiKey ?? undefined })
    case 'openai-compatible':
      return createOpenAICompatibleProvider({ id: provider.id, baseUrl: provider.base_url || '', model: provider.model, apiKey: apiKey ?? undefined })
    case 'mock':
    default:
      return createMockProvider(provider.id || 'mock')
  }
}
