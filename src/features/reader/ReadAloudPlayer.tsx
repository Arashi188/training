import { useEffect, useRef, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward, Volume2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react'
import { createBrowserTTS, isSpeechSynthesisSupported, type TTSVoiceInfo } from '../../lib/speech/tts'
import { clampRate, friendlyVoiceLabel, groupVoicesByLang, pickPreferredVoice, readLocalVoicePrefs, sortVoices, writeLocalVoicePrefs, type VoicePrefs } from '../../lib/speech/voicePrefs'
import type { SpeechItem } from '../../lib/speech/lessonSpeech'

export type ReadAloudState = {
  playing: boolean
  paused: boolean
  index: number
  currentId: string | null
  supported: boolean
  noVoices: boolean
}

export function useReadAloudController(opts: {
  items: SpeechItem[]
  enabled: boolean
  lessonKey: string
  profilePrefs?: any
  onPersistPrefs?: (p: VoicePrefs) => void
  onCurrentChange?: (item: SpeechItem | null) => void
  onProgress?: (index: number) => void
}) {
  const { items, enabled, lessonKey, profilePrefs, onPersistPrefs, onCurrentChange, onProgress } = opts
  const ttsRef = useRef(createBrowserTTS())
  const [supported] = useState(() => isSpeechSynthesisSupported() && ttsRef.current.supported)
  const [voices, setVoices] = useState<TTSVoiceInfo[]>([])
  const [prefs, setPrefs] = useState<VoicePrefs>(() => {
    const local = readLocalVoicePrefs()
    const v = profilePrefs && typeof profilePrefs === 'object' && typeof profilePrefs.voice === 'string' ? profilePrefs.voice : local.voiceURI
    const r = profilePrefs && typeof profilePrefs === 'object' && typeof profilePrefs.rate === 'number' ? profilePrefs.rate : local.rate
    const persona = profilePrefs && typeof profilePrefs === 'object' && typeof profilePrefs.persona === 'string' ? profilePrefs.persona : local.persona
    return { voiceURI: v || '', rate: clampRate(Number(r ?? 1)), persona: persona || 'default' }
  })
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [quizGateId, setQuizGateId] = useState<string | null>(null)
  const [wakeLock, setWakeLock] = useState<any>(null)
  const indexRef = useRef(index)
  const playingRef = useRef(playing)
  const pausedRef = useRef(paused)
  const quizGateRef = useRef<string | null>(null)
  useEffect(() => { indexRef.current = index }, [index])
  useEffect(() => { playingRef.current = playing }, [playing])
  useEffect(() => { pausedRef.current = paused }, [paused])
  useEffect(() => { quizGateRef.current = quizGateId }, [quizGateId])

  // voices
  useEffect(() => {
    if (!supported) return
    const off = ttsRef.current.onVoicesChanged(() => {
      const v = sortVoices(ttsRef.current.getVoices())
      setVoices(v)
      setPrefs(p => {
        if (p.voiceURI && v.some(x => x.voiceURI === p.voiceURI)) return p
        const picked = pickPreferredVoice(v, p.voiceURI)
        const next = { ...p, voiceURI: picked?.voiceURI || '' }
        writeLocalVoicePrefs(next)
        return next
      })
    })
    return off
  }, [supported])

  // resume position per lesson
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem(`cctsrc:voice:resume:${lessonKey}`)
      if (!raw) return
      const n = Number(raw)
      if (Number.isFinite(n) && n >= 0 && n < items.length) setIndex(n)
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonKey])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try { window.localStorage.setItem(`cctsrc:voice:resume:${lessonKey}`, String(index)) } catch {}
    onProgress?.(index)
  }, [index, lessonKey, onProgress])

  useEffect(() => { onCurrentChange?.(items[index] || null) }, [index, items, onCurrentChange])

  const acquireWakeLock = async () => {
    try {
      const nav: any = navigator
      if (!nav?.wakeLock?.request) return
      const wl = await nav.wakeLock.request('screen')
      setWakeLock(wl)
      wl.addEventListener?.('release', () => setWakeLock(null))
    } catch {}
  }
  const releaseWakeLock = async () => {
    try { await wakeLock?.release?.() } catch {}
    setWakeLock(null)
  }

  const updateMediaSession = (item: SpeechItem | null, isPlaying: boolean) => {
    try {
      const ms: any = (navigator as any).mediaSession
      if (!ms) return
      if (item) ms.metadata = new (window as any).MediaMetadata({ title: 'Lesson read-aloud', artist: 'CCTSRC', album: item.kind === 'quiz' ? 'Knowledge check' : 'Lesson' })
      ms.playbackState = isPlaying ? 'playing' : 'paused'
      ms.setActionHandler?.('play', () => { void playFrom(indexRef.current) })
      ms.setActionHandler?.('pause', () => pause())
      ms.setActionHandler?.('previoustrack', () => prev())
      ms.setActionHandler?.('nexttrack', () => next())
    } catch {}
  }

  const speakIndex = (i: number) => {
    if (!supported || !enabled) return
    if (i < 0 || i >= items.length) { stop(); return }
    const item = items[i]
    if (item.kind === 'quiz') {
      // Read question/options, then pause and wait for Continue.
      setQuizGateId(item.id)
      setPlaying(true); setPaused(false)
      updateMediaSession(item, true)
      void acquireWakeLock()
      ttsRef.current.speak({
        text: item.text,
        voiceURI: prefs.voiceURI || undefined,
        rate: prefs.rate,
        onEnd: () => {
          // Pause at quiz gate
          setPlaying(false); setPaused(false)
          updateMediaSession(item, false)
        },
        onError: () => { setPlaying(false); setPaused(false) },
      })
      return
    }
    setPlaying(true); setPaused(false)
    updateMediaSession(item, true)
    void acquireWakeLock()
    ttsRef.current.speak({
      text: item.text,
      voiceURI: prefs.voiceURI || undefined,
      rate: prefs.rate,
      onEnd: () => {
        if (quizGateRef.current) return
        const nextIdx = indexRef.current + 1
        if (nextIdx < items.length) {
          setIndex(nextIdx)
          // speak next on next tick
          setTimeout(() => speakIndex(nextIdx), 0)
        } else {
          setPlaying(false); setPaused(false)
          void releaseWakeLock()
          updateMediaSession(null, false)
        }
      },
      onError: () => { setPlaying(false); setPaused(false); void releaseWakeLock() },
    })
  }

  const playFrom = async (i: number) => {
    if (!supported || !enabled) return
    const clamped = Math.max(0, Math.min(i, Math.max(0, items.length - 1)))
    setQuizGateId(null)
    setIndex(clamped)
    speakIndex(clamped)
  }

  const play = () => {
    if (!supported || !enabled) return
    if (quizGateId) { // resume after quiz gate
      setQuizGateId(null)
      const nextIdx = Math.min(indexRef.current + 1, items.length - 1)
      setIndex(nextIdx)
      speakIndex(nextIdx)
      return
    }
    if (pausedRef.current) {
      try { ttsRef.current.resume() } catch {}
      setPaused(false); setPlaying(true)
      updateMediaSession(items[indexRef.current] || null, true)
      return
    }
    void playFrom(indexRef.current)
  }

  const pause = () => {
    if (!supported) return
    try { ttsRef.current.pause() } catch {}
    setPaused(true); setPlaying(false)
    updateMediaSession(items[indexRef.current] || null, false)
  }

  const stop = () => {
    try { ttsRef.current.cancel() } catch {}
    setPlaying(false); setPaused(false); setQuizGateId(null)
    void releaseWakeLock()
    updateMediaSession(items[indexRef.current] || null, false)
  }

  const next = () => {
    const i = Math.min(indexRef.current + 1, items.length - 1)
    setQuizGateId(null)
    setIndex(i)
    if (playingRef.current || pausedRef.current) speakIndex(i)
  }
  const prev = () => {
    const i = Math.max(indexRef.current - 1, 0)
    setQuizGateId(null)
    setIndex(i)
    if (playingRef.current || pausedRef.current) speakIndex(i)
  }

  const setRate = (rate: number) => {
    const next = { ...prefs, rate: clampRate(rate) }
    setPrefs(next); writeLocalVoicePrefs(next); onPersistPrefs?.(next)
    // apply on next utterance; if currently speaking, restart current sentence
    if (playingRef.current) speakIndex(indexRef.current)
  }
  const setVoice = (voiceURI: string) => {
    const next = { ...prefs, voiceURI }
    setPrefs(next); writeLocalVoicePrefs(next); onPersistPrefs?.(next)
    if (playingRef.current) speakIndex(indexRef.current)
  }
  const previewVoice = (voiceURI?: string) => {
    if (!supported) return
    try {
      ttsRef.current.cancel()
      ttsRef.current.speak({ text: 'This is a preview of the selected voice.', voiceURI: voiceURI || prefs.voiceURI || undefined, rate: prefs.rate })
    } catch {}
  }

  // cancel on unmount / route change handled by consumer calling stop; also cleanup here
  useEffect(() => () => { try { ttsRef.current.cancel() } catch {}; void releaseWakeLock() }, []) // eslint-disable-line

  const current = items[index] || null
  const hasVoices = voices.length > 0
  return {
    supported, enabled,
    voices, hasVoices, prefs, setRate, setVoice, previewVoice,
    items, index, setIndex, current, playing, paused,
    play, pause, stop, next, prev, playFrom,
    quizGateId, continueAfterQuiz: play,
  }
}

export function ReadAloudPlayer(props: {
  controller: ReturnType<typeof useReadAloudController>
  courseVoiceEnabled: boolean
  lessonTitle: string
}) {
  const { controller: c, courseVoiceEnabled, lessonTitle } = props
  const [open, setOpen] = useState(true)
  if (!courseVoiceEnabled) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
        Read-aloud is turned off for this course.
      </div>
    )
  }
  if (!c.supported) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
        <p className="font-medium text-slate-900 mb-1">Read aloud</p>
        <p>Your browser does not support speech synthesis. You can continue reading the lesson text.</p>
      </div>
    )
  }
  const noVoices = c.supported && c.voices.length === 0
  const progress = c.items.length ? Math.round(((c.index + 1) / c.items.length) * 100) : 0
  const groups = groupVoicesByLang(c.voices)
  const currentLabel = c.current ? `Sentence ${c.index + 1} of ${c.items.length}` : 'Ready'

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 flex items-center gap-2"><Volume2 size={16}/> Read aloud</p>
            <p className="text-xs text-slate-600 mt-0.5">Voice uses more data than reading. {currentLabel}.</p>
          </div>
          <button type="button" className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-slate-100" onClick={() => setOpen(v=>!v)} aria-label={open ? 'Collapse read aloud controls' : 'Expand read aloud controls'}>
            {open ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
          </button>
        </div>
        {open && (
          <div className="mt-3 space-y-3">
            {noVoices && <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">No usable voices were found on this device. You can continue reading the lesson text.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => c.prev()} className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50" aria-label="Previous sentence"><SkipBack size={16}/></button>
              {c.playing ? (
                <button type="button" onClick={() => c.pause()} className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700" aria-label="Pause"><Pause size={16}/> Pause</button>
              ) : (
                <button type="button" onClick={() => c.play()} disabled={c.items.length===0} className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50" aria-label="Play"><Play size={16}/> {c.paused ? 'Resume' : c.quizGateId ? 'Continue listening' : 'Play'}</button>
              )}
              <button type="button" onClick={() => c.next()} className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50" aria-label="Next sentence"><SkipForward size={16}/></button>
              <button type="button" onClick={() => c.playFrom(0)} className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50" aria-label="Restart lesson"><RotateCcw size={16}/></button>
            </div>
            <div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden" aria-label="Read-aloud progress"><div className="h-full bg-indigo-600" style={{width:`${progress}%`}}/></div>
              <p className="text-xs text-slate-500 mt-1">Tip: click a paragraph to listen from there. Shortcuts: P play/pause.</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm text-slate-700">Speed
                <select className="mt-1 w-full h-10 border border-slate-300 rounded-lg px-2" value={String(c.prefs.rate)} onChange={(e)=>c.setRate(Number(e.target.value))}>
                  {[0.75,0.9,1,1.1,1.25,1.5].map(r => <option key={r} value={r}>{r}x</option>)}
                </select>
              </label>
              <div className="text-sm text-slate-700">
                <div className="flex items-center justify-between"><span>Voice</span><button type="button" className="text-xs text-indigo-700 underline" onClick={()=>c.previewVoice()}>Preview</button></div>
                <select className="mt-1 w-full h-10 border border-slate-300 rounded-lg px-2" value={c.prefs.voiceURI} onChange={(e)=>c.setVoice(e.target.value)} disabled={noVoices}>
                  <option value="">Auto (preferred)</option>
                  {groups.map(g => (
                    <optgroup key={g.lang} label={g.lang}>
                      {g.voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{friendlyVoiceLabel(v)}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
            {c.quizGateId && <div className="text-sm text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg p-3">Knowledge check read aloud. Review the question, then press <strong>Continue listening</strong> to resume.</div>}
            <p className="text-xs text-slate-500">On phones, playback must start from a tap and may stop when the screen locks. Your selected voice and speed are saved for this device/account.</p>
          </div>
        )}
      </div>
      {(c.playing || c.paused) && (
        <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:w-[360px] z-40 rounded-xl border border-slate-200 bg-white shadow-lg p-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => c.playing ? c.pause() : c.play()} className="h-10 w-10 inline-flex items-center justify-center rounded-lg bg-indigo-600 text-white" aria-label={c.playing ? 'Pause' : 'Play'}>{c.playing ? <Pause size={16}/> : <Play size={16}/>}</button>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900 truncate">{lessonTitle}</p>
              <p className="text-xs text-slate-600 truncate">Read aloud · {currentLabel}</p>
            </div>
            <button type="button" onClick={() => c.stop()} className="text-xs text-slate-600 hover:text-slate-900 underline">Stop</button>
          </div>
        </div>
      )}
    </div>
  )
}
