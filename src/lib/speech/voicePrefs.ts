import type { TTSVoiceInfo } from './tts'

export type VoicePrefs = {
  voiceURI: string
  rate: number
  persona: string
  sttLang: string
  autoSendOnSilence: boolean
  captions: boolean
  voiceMode: 'push_to_talk' | 'toggle'
}

export const DEFAULT_VOICE_PREFS: VoicePrefs = {
  voiceURI: '',
  rate: 1,
  persona: 'default',
  sttLang: 'en-NG',
  autoSendOnSilence: true,
  captions: true,
  voiceMode: 'push_to_talk',
}

export function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1
  return Math.min(1.5, Math.max(0.75, rate))
}

const LANG_PRIORITY = ['en-ng', 'en-gb', 'en-za', 'en-us', 'en']

export function sortVoices(voices: TTSVoiceInfo[]): TTSVoiceInfo[] {
  const score = (v: TTSVoiceInfo) => {
    const lang = (v.lang || '').toLowerCase()
    let p = LANG_PRIORITY.length
    for (let i = 0; i < LANG_PRIORITY.length; i++) {
      if (lang === LANG_PRIORITY[i] || lang.startsWith(LANG_PRIORITY[i] + '-')) { p = i; break }
      if (LANG_PRIORITY[i] === 'en' && lang.startsWith('en')) { p = Math.min(p, LANG_PRIORITY.length - 1) }
    }
    return p
  }
  return [...voices].sort((a, b) => {
    const sa = score(a), sb = score(b)
    if (sa !== sb) return sa - sb
    if (a.default !== b.default) return a.default ? -1 : 1
    return a.name.localeCompare(b.name) || a.lang.localeCompare(b.lang)
  })
}

export function pickPreferredVoice(voices: TTSVoiceInfo[], preferredURI?: string): TTSVoiceInfo | null {
  if (!voices.length) return null
  if (preferredURI) {
    const exact = voices.find(v => v.voiceURI === preferredURI)
    if (exact) return exact
  }
  const sorted = sortVoices(voices)
  return sorted[0] || null
}

export function friendlyVoiceLabel(v: TTSVoiceInfo): string {
  const lang = v.lang || 'unknown'
  return `${v.name} (${lang})${v.default ? ' · default' : ''}${v.localService ? '' : ' · online'}`
}

export function groupVoicesByLang(voices: TTSVoiceInfo[]): { lang: string; voices: TTSVoiceInfo[] }[] {
  const map = new Map<string, TTSVoiceInfo[]>()
  for (const v of sortVoices(voices)) {
    const lang = v.lang || 'Unknown'
    if (!map.has(lang)) map.set(lang, [])
    map.get(lang)!.push(v)
  }
  return Array.from(map.entries()).map(([lang, vs]) => ({ lang, voices: vs }))
}

// Local persistence (immediate, works offline/demo)
const LOCAL_KEY = 'cctsrc:voice:prefs'
export function readLocalVoicePrefs(): VoicePrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_VOICE_PREFS }
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY)
    if (!raw) return { ...DEFAULT_VOICE_PREFS }
    const p = JSON.parse(raw)
    return {
      voiceURI: typeof p.voiceURI === 'string' ? p.voiceURI : '',
      rate: clampRate(Number(p.rate ?? 1)),
      persona: typeof p.persona === 'string' ? p.persona : 'default',
      sttLang: typeof p.sttLang === 'string' ? p.sttLang : DEFAULT_VOICE_PREFS.sttLang,
      autoSendOnSilence: typeof p.autoSendOnSilence === 'boolean' ? p.autoSendOnSilence : DEFAULT_VOICE_PREFS.autoSendOnSilence,
      captions: typeof p.captions === 'boolean' ? p.captions : DEFAULT_VOICE_PREFS.captions,
      voiceMode: p.voiceMode === 'toggle' ? 'toggle' : 'push_to_talk',
    }
  } catch { return { ...DEFAULT_VOICE_PREFS } }
}
export function writeLocalVoicePrefs(p: VoicePrefs) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify({
      voiceURI: p.voiceURI || '',
      rate: clampRate(p.rate),
      persona: p.persona || 'default',
      sttLang: p.sttLang || DEFAULT_VOICE_PREFS.sttLang,
      autoSendOnSilence: !!p.autoSendOnSilence,
      captions: p.captions !== false,
      voiceMode: p.voiceMode === 'toggle' ? 'toggle' : 'push_to_talk',
    }))
  } catch {}
}

export function voicePrefsFromProfilePrefs(prefs: any): Partial<VoicePrefs> {
  if (!prefs || typeof prefs !== 'object') return {}
  return {
    voiceURI: typeof prefs.voice === 'string' ? prefs.voice : undefined,
    rate: typeof prefs.rate === 'number' ? clampRate(prefs.rate) : undefined,
    persona: typeof prefs.persona === 'string' ? prefs.persona : undefined,
    sttLang: typeof prefs.sttLang === 'string' ? prefs.sttLang : undefined,
    autoSendOnSilence: typeof prefs.autoSendOnSilence === 'boolean' ? prefs.autoSendOnSilence : undefined,
    captions: typeof prefs.captions === 'boolean' ? prefs.captions : undefined,
    voiceMode: prefs.voiceMode === 'toggle' || prefs.voiceMode === 'push_to_talk' ? prefs.voiceMode : undefined,
  }
}

export function mergeVoicePrefs(profilePrefs: any): VoicePrefs {
  const local = readLocalVoicePrefs()
  const fromProfile = voicePrefsFromProfilePrefs(profilePrefs)
  return {
    voiceURI: fromProfile.voiceURI ?? local.voiceURI,
    rate: fromProfile.rate ?? local.rate,
    persona: fromProfile.persona ?? local.persona,
    sttLang: fromProfile.sttLang ?? local.sttLang,
    autoSendOnSilence: fromProfile.autoSendOnSilence ?? local.autoSendOnSilence,
    captions: fromProfile.captions ?? local.captions,
    voiceMode: fromProfile.voiceMode ?? local.voiceMode,
  }
}

const MIC_EXPLAIN_KEY = 'cctsrc:voice:mic-explained'
export function readMicExplained(): boolean {
  if (typeof window === 'undefined') return false
  try { return window.localStorage.getItem(MIC_EXPLAIN_KEY) === '1' } catch { return false }
}
export function writeMicExplained(): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(MIC_EXPLAIN_KEY, '1') } catch {}
}
