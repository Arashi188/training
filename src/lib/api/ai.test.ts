import { describe, expect, it } from 'vitest'
import { getAiSettings, listAiFeedback, listAiProviders } from './ai'

describe('ai admin api guards', () => {
  it('throws when supabase not configured', async () => {
    await expect(listAiProviders()).rejects.toThrow(/Service not configured/i)
    await expect(getAiSettings()).rejects.toThrow(/Service not configured/i)
    await expect(listAiFeedback()).rejects.toThrow(/Service not configured/i)
  })
})
