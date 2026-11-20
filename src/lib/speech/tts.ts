export type TTSVoiceInfo = {
  voiceURI: string
  name: string
  lang: string
  localService: boolean
  default: boolean
}

export type SpeakSentenceOptions = {
  text: string
  voiceURI?: string
  rate?: number
  onStart?: () => void
  onEnd?: () => void
  onError?: (err: unknown) => void
  onBoundary?: (charIndex: number) => void
}

export interface TextToSpeech {
  readonly supported: boolean
  getVoices(): TTSVoiceInfo[]
  onVoicesChanged(cb: () => void): () => void
  speak(opts: SpeakSentenceOptions): void
  cancel(): void
  pause(): void
  resume(): void
  readonly speaking: boolean
  readonly paused: boolean
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined'
}

function toInfo(v: SpeechSynthesisVoice): TTSVoiceInfo {
  return { voiceURI: v.voiceURI, name: v.name, lang: v.lang || '', localService: !!v.localService, default: !!v.default }
}

export class BrowserTTS implements TextToSpeech {
  private synth: SpeechSynthesis | null
  constructor() {
    this.synth = isSpeechSynthesisSupported() ? window.speechSynthesis : null
  }
  get supported() { return !!this.synth }
  getVoices(): TTSVoiceInfo[] {
    if (!this.synth) return []
    try { return this.synth.getVoices().map(toInfo) } catch { return [] }
  }
  onVoicesChanged(cb: () => void): () => void {
    if (!this.synth) return () => {}
    const handler = () => cb()
    try {
      this.synth.addEventListener?.('voiceschanged', handler)
      // Some browsers only expose onvoiceschanged
      ;(this.synth as any).onvoiceschanged = handler
    } catch {}
    // Also trigger once async in case voices are already available
    setTimeout(cb, 0)
    return () => {
      try {
        this.synth?.removeEventListener?.('voiceschanged', handler)
        if ((this.synth as any)?.onvoiceschanged === handler) (this.synth as any).onvoiceschanged = null
      } catch {}
    }
  }
  private pickVoice(voiceURI?: string): SpeechSynthesisVoice | null {
    if (!this.synth) return null
    const voices = this.synth.getVoices()
    if (!voices.length) return null
    if (voiceURI) {
      const exact = voices.find(v => v.voiceURI === voiceURI)
      if (exact) return exact
    }
    return null
  }
  speak(opts: SpeakSentenceOptions): void {
    if (!this.synth) { opts.onError?.(new Error('Speech synthesis not supported')); return }
    try {
      // Cancel any current utterance to ensure one-utterance-per-sentence behavior.
      this.synth.cancel()
      const u = new SpeechSynthesisUtterance(opts.text)
      const voice = this.pickVoice(opts.voiceURI)
      if (voice) u.voice = voice
      const rate = typeof opts.rate === 'number' && Number.isFinite(opts.rate) ? Math.min(1.5, Math.max(0.75, opts.rate)) : 1
      u.rate = rate
      u.onstart = () => opts.onStart?.()
      u.onend = () => opts.onEnd?.()
      u.onerror = (e) => opts.onError?.(e)
      u.onboundary = (e) => { if (typeof e.charIndex === 'number') opts.onBoundary?.(e.charIndex) }
      this.synth.speak(u)
    } catch (err) {
      opts.onError?.(err)
    }
  }
  cancel(): void { try { this.synth?.cancel() } catch {} }
  pause(): void { try { this.synth?.pause() } catch {} }
  resume(): void { try { this.synth?.resume() } catch {} }
  get speaking() { try { return !!this.synth?.speaking } catch { return false } }
  get paused() { try { return !!this.synth?.paused } catch { return false } }
}

export function createBrowserTTS(): TextToSpeech {
  return new BrowserTTS()
}
