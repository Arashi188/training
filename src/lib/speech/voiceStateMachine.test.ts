import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VoiceConversationMachine } from './voiceStateMachine'

describe('VoiceConversationMachine', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('transitions idle -> listening -> thinking on submit', () => {
    const states: string[] = []
    const sent: string[] = []
    const m = new VoiceConversationMachine({ autoSendOnSilence: false, onStateChange: s => states.push(s), onSend: t => sent.push(t) })
    m.startListening()
    m.onSpeechResult('Hello tutor', '', true)
    m.submitTranscript()
    expect(states).toEqual(['listening', 'thinking'])
    expect(sent).toEqual(['Hello tutor'])
    expect(m.state).toBe('thinking')
  })

  it('auto-sends after silence when enabled', () => {
    const sent: string[] = []
    const m = new VoiceConversationMachine({ autoSendOnSilence: true, silenceMs: 2500, onSend: t => sent.push(t) })
    m.startListening()
    m.onSpeechResult('What is grace?', '', true)
    expect(sent).toEqual([])
    vi.advanceTimersByTime(2499)
    expect(sent).toEqual([])
    vi.advanceTimersByTime(1)
    expect(sent).toEqual(['What is grace?'])
    expect(m.state).toBe('thinking')
  })

  it('editing transcript prevents auto-send until explicit submit', () => {
    const sent: string[] = []
    const m = new VoiceConversationMachine({ autoSendOnSilence: true, silenceMs: 2500, onSend: t => sent.push(t) })
    m.startListening()
    m.onSpeechResult('Hello', '', true)
    m.beginEdit()
    vi.advanceTimersByTime(3000)
    expect(sent).toEqual([])
    m.setTranscript('Hello edited')
    vi.advanceTimersByTime(3000)
    expect(sent).toEqual([])
    m.submitTranscript()
    expect(sent).toEqual(['Hello edited'])
  })

  it('barge-in stops speaking and returns to listening', () => {
    const events: string[] = []
    const m = new VoiceConversationMachine({ autoSendOnSilence: false, onBargeIn: () => events.push('barge'), onStateChange: s => events.push(s) })
    m.startListening()
    m.onSpeechResult('Question', '', true)
    m.submitTranscript()
    m.beginSpeaking()
    expect(m.state).toBe('speaking')
    m.bargeIn()
    expect(events).toContain('barge')
    expect(m.state).toBe('listening')
  })

  it('startListening during speaking triggers barge-in', () => {
    const events: string[] = []
    const m = new VoiceConversationMachine({ autoSendOnSilence: false, onBargeIn: () => events.push('barge') })
    m.startListening()
    m.onSpeechResult('Q', '', true)
    m.submitTranscript()
    m.beginSpeaking()
    m.startListening()
    expect(events).toEqual(['barge'])
    expect(m.state).toBe('listening')
  })
})
