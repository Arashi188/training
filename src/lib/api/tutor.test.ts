import { describe, expect, it, vi } from 'vitest'
import { streamTutorResponse, tutorMockEnabled } from './tutor'

describe('tutor api (mock)', () => {
  it('streams mock response when VITE_TUTOR_MOCK=true', async () => {
    vi.stubEnv('VITE_TUTOR_MOCK', 'true')
    expect(tutorMockEnabled()).toBe(true)
    const events: any[] = []
    for await (const ev of streamTutorResponse({
      lessonId: 'lesson-1',
      messages: [{ role: 'user', content: 'Explain this simply' }],
      mode: 'text',
    })) events.push(ev)
    expect(events[0].type).toBe('meta')
    expect(events.some(e => e.type === 'delta')).toBe(true)
    const done = events.find(e => e.type === 'done')
    expect(done).toBeTruthy()
    expect(String(done.text).length).toBeGreaterThan(10)
    vi.unstubAllEnvs()
  })

  it('falls back to mock stream when supabase not configured', async () => {
    vi.stubEnv('VITE_TUTOR_MOCK', '')
    const events: any[] = []
    for await (const ev of streamTutorResponse({
      lessonId: 'lesson-1',
      messages: [{ role: 'user', content: 'Quiz me' }],
      mode: 'text',
    })) events.push(ev)
    expect(events.find(e => e.type === 'done')).toBeTruthy()
    vi.unstubAllEnvs()
  })
})
