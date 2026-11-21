export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking'

export type VoiceMachineConfig = {
  autoSendOnSilence: boolean
  silenceMs?: number
  onStateChange?: (state: VoiceState) => void
  onTranscriptChange?: (transcript: string, interim: string) => void
  onSend?: (text: string) => void
  onBargeIn?: () => void
  onAutoSendScheduled?: (ms: number | null) => void
}

export class VoiceConversationMachine {
  state: VoiceState = 'idle'
  transcript = ''
  interim = ''
  private editing = false
  private silenceTimer: ReturnType<typeof setTimeout> | null = null
  private cfg: Required<Pick<VoiceMachineConfig, 'autoSendOnSilence' | 'silenceMs'>> & Omit<VoiceMachineConfig, 'autoSendOnSilence' | 'silenceMs'>

  constructor(cfg: VoiceMachineConfig) {
    this.cfg = { silenceMs: 2500, ...cfg }
  }

  updateConfig(cfg: Partial<VoiceMachineConfig>) {
    this.cfg = { ...this.cfg, ...cfg }
    if (!this.cfg.autoSendOnSilence) this.clearSilenceTimer()
  }

  private setState(next: VoiceState) {
    if (this.state === next) return
    this.state = next
    this.cfg.onStateChange?.(next)
  }

  private emitTranscript() {
    this.cfg.onTranscriptChange?.(this.transcript, this.interim)
  }

  private clearSilenceTimer() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer)
      this.silenceTimer = null
      this.cfg.onAutoSendScheduled?.(null)
    }
  }

  private scheduleAutoSend() {
    this.clearSilenceTimer()
    if (!this.cfg.autoSendOnSilence || this.editing) return
    const text = this.transcript.trim()
    if (!text) return
    this.silenceTimer = setTimeout(() => {
      this.silenceTimer = null
      this.cfg.onAutoSendScheduled?.(null)
      this.submitTranscript()
    }, this.cfg.silenceMs)
    this.cfg.onAutoSendScheduled?.(this.cfg.silenceMs)
  }

  /** User pressed mic in idle state. */
  startListening() {
    if (this.state === 'speaking') this.bargeIn()
    if (this.state === 'thinking') return
    this.clearSilenceTimer()
    this.editing = false
    this.interim = ''
    this.setState('listening')
  }

  /** Push-to-talk release or toggle stop while listening. */
  stopListening() {
    if (this.state !== 'listening') return
    this.clearSilenceTimer()
    // If there's text and auto-send is off, stay in listening-adjacent idle with transcript for review.
    if (this.transcript.trim() && this.cfg.autoSendOnSilence && !this.editing) {
      this.submitTranscript()
      return
    }
    this.setState('idle')
  }

  /** STT interim/final result. */
  onSpeechResult(transcript: string, interim: string, isFinal: boolean) {
    if (this.state !== 'listening') return
    this.interim = isFinal ? '' : interim
    if (isFinal) {
      // transcript may be final text for this result; prefer it
      const next = transcript.trim()
      if (next) this.transcript = next
    } else if (transcript.trim()) {
      // some implementations give combined transcript in interim mode
      this.transcript = transcript.trim()
    }
    this.emitTranscript()
    this.scheduleAutoSend()
  }

  /** User tapped transcript to edit - disables auto-send until they explicitly send. */
  beginEdit() {
    if (!this.transcript && !this.interim) return
    this.editing = true
    this.clearSilenceTimer()
  }

  setTranscript(text: string) {
    this.transcript = text
    this.emitTranscript()
    if (this.cfg.autoSendOnSilence && !this.editing) this.scheduleAutoSend()
  }

  submitTranscript() {
    const text = this.transcript.trim()
    if (!text) return
    this.clearSilenceTimer()
    this.editing = false
    this.interim = ''
    this.transcript = ''
    this.emitTranscript()
    this.setState('thinking')
    this.cfg.onSend?.(text)
  }

  /** Tutor started speaking. */
  beginSpeaking() {
    if (this.state === 'thinking' || this.state === 'idle') this.setState('speaking')
  }

  /** Tutor finished speaking. */
  finishSpeaking() {
    if (this.state === 'speaking') this.setState('idle')
  }

  /** User interrupts tutor speech. */
  bargeIn() {
    if (this.state !== 'speaking') return
    this.cfg.onBargeIn?.()
    this.interim = ''
    this.transcript = ''
    this.editing = false
    this.emitTranscript()
    this.setState('listening')
  }

  /** Model response complete, no speech. */
  finishThinking() {
    if (this.state === 'thinking') this.setState('idle')
  }

  cancel() {
    this.clearSilenceTimer()
    this.interim = ''
    this.editing = false
    this.setState('idle')
  }

  destroy() {
    this.clearSilenceTimer()
  }
}
