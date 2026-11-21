export type STTState = 'idle' | 'listening' | 'error' | 'unsupported'

export type STTResult = {
  transcript: string
  interim: string
  isFinal: boolean
}

export interface SpeechToText {
  readonly supported: boolean
  start(opts?: { lang?: string; continuous?: boolean; interimResults?: boolean }): void
  stop(): void
  abort(): void
  onResult(cb: (r: STTResult) => void): () => void
  onError(cb: (err: { code: string; message: string }) => void): () => void
  onEnd(cb: () => void): () => void
}

function getRecognitionCtor(): any {
  if (typeof window === 'undefined') return null
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null
}

export function isSpeechRecognitionSupported(): boolean {
  return !!getRecognitionCtor()
}

export class BrowserSTT implements SpeechToText {
  private Ctor = getRecognitionCtor()
  private rec: any = null
  private resultCbs = new Set<(r: STTResult) => void>()
  private errorCbs = new Set<(e: { code: string; message: string }) => void>()
  private endCbs = new Set<() => void>()

  get supported() { return !!this.Ctor }

  start(opts?: { lang?: string; continuous?: boolean; interimResults?: boolean }) {
    if (!this.Ctor) { this.emitError('unsupported', 'Speech recognition is not supported in this browser.'); return }
    this.abort()
    const rec = new this.Ctor()
    this.rec = rec
    rec.lang = opts?.lang || 'en-NG'
    rec.continuous = !!opts?.continuous
    rec.interimResults = opts?.interimResults ?? true
    rec.onresult = (event: any) => {
      let interim = ''
      let final = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i]
        const txt = r?.[0]?.transcript || ''
        if (r.isFinal) final += txt
        else interim += txt
      }
      const transcript = (final || interim).trim()
      this.resultCbs.forEach(cb => cb({ transcript, interim: interim.trim(), isFinal: !!final }))
    }
    rec.onerror = (event: any) => {
      const code = String(event?.error || 'error')
      const message =
        code === 'not-allowed' || code === 'service-not-allowed' ? 'Microphone permission was denied. You can still type your question.'
        : code === 'no-speech' ? 'No speech was detected. Please try again.'
        : code === 'audio-capture' ? 'No microphone was found. Please check your microphone.'
        : code === 'network' ? 'Speech recognition network error. Please try again.'
        : 'Speech recognition error. Please try again.'
      this.emitError(code, message)
    }
    rec.onend = () => { this.endCbs.forEach(cb => cb()) }
    try { rec.start() } catch (e: any) { this.emitError('start-failed', e?.message || 'Could not start speech recognition.') }
  }

  stop() { try { this.rec?.stop() } catch {} }
  abort() { try { this.rec?.abort() } catch {} this.rec = null }

  onResult(cb: (r: STTResult) => void) { this.resultCbs.add(cb); return () => this.resultCbs.delete(cb) }
  onError(cb: (e: { code: string; message: string }) => void) { this.errorCbs.add(cb); return () => this.errorCbs.delete(cb) }
  onEnd(cb: () => void) { this.endCbs.add(cb); return () => this.endCbs.delete(cb) }

  private emitError(code: string, message: string) { this.errorCbs.forEach(cb => cb({ code, message })) }
}

export class ServerSTTStub implements SpeechToText {
  // Optional stub: record short clip, send to Edge Function, discard immediately. Disabled by default.
  get supported() { return false }
  start() { /* stub */ }
  stop() { /* stub */ }
  abort() { /* stub */ }
  onResult(_cb: (r: STTResult) => void) { return () => {} }
  onError(_cb: (e: { code: string; message: string }) => void) { return () => {} }
  onEnd(_cb: () => void) { return () => {} }
}
