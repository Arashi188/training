// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TutorDrawer } from './TutorDrawer'

const pushToast = vi.fn()
vi.mock('../../store/useLmsStore', () => ({
  useLmsStore: (sel: any) => sel({ pushToast }),
}))

const streamTutorResponse = vi.fn()
const deleteTutorConversation = vi.fn()
const submitTutorFeedback = vi.fn()
vi.mock('../../lib/api/tutor', () => ({
  streamTutorResponse: (...args: any[]) => streamTutorResponse(...args),
  deleteTutorConversation: (...args: any[]) => deleteTutorConversation(...args),
  submitTutorFeedback: (...args: any[]) => submitTutorFeedback(...args),
}))

vi.mock('../../lib/speech/tts', () => ({
  createBrowserTTS: () => ({ speak: vi.fn(), cancel: vi.fn() }),
}))
vi.mock('../../lib/speech/stt', () => ({
  BrowserSTT: class { supported = true; start(){} stop(){} abort(){} onResult(){return ()=>{}} onError(){return ()=>{}} onEnd(){return ()=>{}} },
  isSpeechRecognitionSupported: () => true,
}))
vi.mock('../../lib/speech/wakeLock', () => ({ requestWakeLock: async () => null }))

beforeEach(() => {
  pushToast.mockReset(); streamTutorResponse.mockReset(); deleteTutorConversation.mockReset(); submitTutorFeedback.mockReset()
  // jsdom missing scrollIntoView
  ;(window.HTMLElement.prototype as any).scrollIntoView = vi.fn()
})
afterEach(() => cleanup())

function renderOpen() {
  return render(<TutorDrawer open={true} onClose={() => {}} lessonId="l1" lessonTitle="Lesson 1" canUseTutor={true} />)
}

describe('TutorDrawer', () => {
  it('renders suggestion chips and sends chip prompt', async () => {
    streamTutorResponse.mockImplementation(async function* () {
      yield { type: 'meta', conversationId: 'c1' }
      yield { type: 'delta', text: 'Hello' }
      yield { type: 'done', text: 'Hello', conversationId: 'c1' }
    })
    renderOpen()
    const chip = screen.getAllByText('Summarise')[0]
    fireEvent.click(chip)
    await waitFor(() => expect(streamTutorResponse).toHaveBeenCalled())
  })

  it('shows error message and allows retry by sending again', async () => {
    streamTutorResponse.mockImplementationOnce(async function* () {
      yield { type: 'error', message: 'Tutor unavailable' }
    })
    renderOpen()
    const input = screen.getByPlaceholderText(/Ask about this lesson/i)
    fireEvent.change(input, { target: { value: 'test question' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false })
    await waitFor(() => expect(screen.getByText('Tutor unavailable')).toBeTruthy())

    streamTutorResponse.mockImplementationOnce(async function* () {
      yield { type: 'done', text: 'Recovered', conversationId: 'c1' }
    })
    fireEvent.change(screen.getByPlaceholderText(/Ask about this lesson/i), { target: { value: 'retry question' } })
    fireEvent.keyDown(screen.getByPlaceholderText(/Ask about this lesson/i), { key: 'Enter', shiftKey: false })
    await waitFor(() => expect(streamTutorResponse).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByText('Recovered')).toBeTruthy())
  })

  it('submits thumbs feedback and deletes conversation', async () => {
    streamTutorResponse.mockImplementation(async function* () {
      yield { type: 'meta', conversationId: 'c1' }
      yield { type: 'done', text: 'Answer', conversationId: 'c1' }
    })
    submitTutorFeedback.mockResolvedValue({})
    deleteTutorConversation.mockResolvedValue({})

    renderOpen()
    const input = screen.getByPlaceholderText(/Ask about this lesson/i)
    fireEvent.change(input, { target: { value: 'question' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false })
    await waitFor(() => expect(screen.getByText('Answer')).toBeTruthy())

    fireEvent.click(screen.getByLabelText('Thumbs up'))
    await waitFor(() => expect(submitTutorFeedback).toHaveBeenCalledWith(expect.objectContaining({ thumbs: 'up' })))

    fireEvent.click(screen.getByTitle('Delete conversation'))
    await waitFor(() => expect(deleteTutorConversation).toHaveBeenCalledWith('c1'))
  })

  it('opens voice settings panel and shows key controls', async () => {
    renderOpen()
    fireEvent.click(screen.getByTitle('Voice settings'))
    expect(screen.getByText('Voice settings')).toBeTruthy()
    expect(screen.getByText(/Recognition language/i)).toBeTruthy()
    expect(screen.getByText(/Auto-send after silence/i)).toBeTruthy()
    expect(screen.getByText(/Captions on/i)).toBeTruthy()
  })

  it('shows mic explanation before first permission prompt', async () => {
    // ensure not explained
    const { readMicExplained } = await import('../../lib/speech/voicePrefs')
    // mock readMicExplained? easier to set localStorage via allowed module; but we mocked voicePrefs partially? no, not mocked.
    // Simulate by clearing storage key through real module
    try { localStorage.removeItem('cctsrc:voice:mic-explained') } catch {}
    renderOpen()
    fireEvent.click(screen.getByLabelText('Talk'))
    await waitFor(() => expect(screen.getByText(/Microphone access/i)).toBeTruthy())
    expect(screen.getByText(/Continue/i)).toBeTruthy()
  })
})
