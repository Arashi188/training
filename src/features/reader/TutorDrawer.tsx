import { useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Copy, Loader2, Mic, MicOff, Plus, Send, Settings, Square, ThumbsDown, ThumbsUp, Trash2, Volume2, X } from 'lucide-react'
import { createBrowserTTS } from '../../lib/speech/tts'
import { deleteTutorConversation, streamTutorResponse, submitTutorFeedback, type TutorMode, type TutorPersona } from '../../lib/api/tutor'
import { useLmsStore } from '../../store/useLmsStore'
import { BrowserSTT, isSpeechRecognitionSupported } from '../../lib/speech/stt'
import { createSentenceChunker } from '../../lib/speech/sentenceChunker'
import { VoiceConversationMachine, type VoiceState } from '../../lib/speech/voiceStateMachine'
import { DEFAULT_VOICE_PREFS, readLocalVoicePrefs, readMicExplained, writeLocalVoicePrefs, writeMicExplained, type VoicePrefs } from '../../lib/speech/voicePrefs'
import { requestWakeLock } from '../../lib/speech/wakeLock'

type Msg = { id: string; role: 'user' | 'assistant'; content: string; pending?: boolean }

const CHIPS = ['Explain simply', 'Give an example', 'Summarise', 'Quiz me'] as const

function uid() { return Math.random().toString(36).slice(2, 10) }

export function TutorDrawer({
  open,
  onClose,
  lessonId,
  lessonTitle,
  focus,
  canUseTutor,
  onResumeReading,
}: {
  open: boolean
  onClose: () => void
  lessonId: string
  lessonTitle: string
  focus?: string
  canUseTutor: boolean
  onResumeReading?: () => void
}) {
  const pushToast = useLmsStore(s => s.pushToast)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [persona, setPersona] = useState<TutorPersona>('calm_teacher')
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [feedbackOpen, setFeedbackOpen] = useState<string | null>(null)
  const [shareCollege, setShareCollege] = useState(false)
  const [feedbackNote, setFeedbackNote] = useState('')
  const [voicePrefs, setVoicePrefs] = useState<VoicePrefs>(() => readLocalVoicePrefs())
  const [voiceState, setVoiceState] = useState<VoiceState>('idle')
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [voiceInterim, setVoiceInterim] = useState('')
  const [voiceError, setVoiceError] = useState('')
  const [showMicExplain, setShowMicExplain] = useState(false)
  const [showVoiceSettings, setShowVoiceSettings] = useState(false)
  const [editingVoice, setEditingVoice] = useState(false)
  const [captions, setCaptions] = useState<string[]>([])

  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const ttsRef = useRef(createBrowserTTS())
  const sttRef = useRef<BrowserSTT | null>(null)
  const voiceMachineRef = useRef<VoiceConversationMachine | null>(null)
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null)
  const voiceQueueRef = useRef<string[]>([])
  const speakingVoiceRef = useRef(false)
  const pendingVoiceAssistantIdRef = useRef<string | null>(null)
  const activeVoiceReplyRef = useRef(false)

  const sttSupported = useMemo(() => isSpeechRecognitionSupported(), [])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy, voiceTranscript, voiceInterim, captions])
  useEffect(() => () => { abortRef.current?.abort(); ttsRef.current.cancel(); sttRef.current?.abort(); voiceMachineRef.current?.destroy(); void wakeRef.current?.release() }, [])
  useEffect(() => { if (!open) { abortRef.current?.abort(); ttsRef.current.cancel(); sttRef.current?.abort(); setSpeakingId(null); setVoiceState('idle'); setVoiceTranscript(''); setVoiceInterim(''); setCaptions([]); voiceMachineRef.current?.cancel(); void wakeRef.current?.release(); wakeRef.current = null } }, [open])

  useEffect(() => { writeLocalVoicePrefs(voicePrefs) }, [voicePrefs])
  useEffect(() => { voiceMachineRef.current?.updateConfig({ autoSendOnSilence: voicePrefs.autoSendOnSilence }) }, [voicePrefs.autoSendOnSilence])

  useEffect(() => {
    const m = new VoiceConversationMachine({
      autoSendOnSilence: voicePrefs.autoSendOnSilence,
      onStateChange: (s) => setVoiceState(s),
      onTranscriptChange: (t, i) => { setVoiceTranscript(t); setVoiceInterim(i) },
      onSend: (text) => { void send(text, 'voice') },
      onBargeIn: () => {
        activeVoiceReplyRef.current = false
        voiceQueueRef.current = []
        speakingVoiceRef.current = false
        ttsRef.current.cancel()
        setCaptions([])
      },
    })
    voiceMachineRef.current = m
    return () => m.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ensureWakeLock = async (active: boolean) => {
    if (active) {
      if (!wakeRef.current) wakeRef.current = await requestWakeLock()
    } else if (wakeRef.current) {
      await wakeRef.current.release(); wakeRef.current = null
    }
  }

  useEffect(() => { void ensureWakeLock(voiceState === 'listening' || voiceState === 'thinking' || voiceState === 'speaking') }, [voiceState])

  const speakNextQueued = () => {
    if (speakingVoiceRef.current) return
    const next = voiceQueueRef.current.shift()
    if (!next) {
      if (activeVoiceReplyRef.current && !busy) {
        activeVoiceReplyRef.current = false
        voiceMachineRef.current?.finishSpeaking()
      }
      return
    }
    speakingVoiceRef.current = true
    if (voicePrefs.captions) setCaptions(c => [...c.slice(-2), next])
    ttsRef.current.speak({
      text: next,
      rate: voicePrefs.rate,
      voiceURI: voicePrefs.voiceURI || undefined,
      onEnd: () => { speakingVoiceRef.current = false; speakNextQueued() },
      onError: () => { speakingVoiceRef.current = false; speakNextQueued() },
    })
  }

  const send = async (text: string, sourceMode: 'text' | 'voice' = 'text') => {
    const question = text.trim()
    if (!question || busy) return
    if (!canUseTutor) { pushToast('Sign in and open an accessible lesson to use the tutor.', 'error'); return }
    setInput('')
    setFeedbackOpen(null)
    setVoiceError('')
    const userMsg: Msg = { id: uid(), role: 'user', content: question }
    const asstId = uid()
    pendingVoiceAssistantIdRef.current = asstId
    const asstMsg: Msg = { id: asstId, role: 'assistant', content: '', pending: true }
    setMessages(prev => [...prev, userMsg, asstMsg])
    setBusy(true)
    if (sourceMode === 'voice') {
      activeVoiceReplyRef.current = true
      voiceQueueRef.current = []
      speakingVoiceRef.current = false
      ttsRef.current.cancel()
      setCaptions([])
    }
    const ac = new AbortController()
    abortRef.current = ac
    try {
      const payloadMsgs = [...messages, userMsg].slice(-10).map(m => ({ role: m.role, content: m.content }))
      let full = ''
      const chunker = createSentenceChunker()
      const mode: TutorMode = sourceMode === 'voice' ? 'voice' : 'text'
      for await (const ev of streamTutorResponse({ lessonId, messages: payloadMsgs, mode, focus, persona, conversationId, signal: ac.signal })) {
        if (ev.type === 'meta') {
          if (ev.conversationId) setConversationId(ev.conversationId)
        } else if (ev.type === 'delta') {
          full += ev.text
          setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: full, pending: true } : m))
          if (sourceMode === 'voice') {
            const sentences = chunker.push(ev.text)
            if (sentences.length) {
              voiceQueueRef.current.push(...sentences)
              voiceMachineRef.current?.beginSpeaking()
              speakNextQueued()
            }
          }
        } else if (ev.type === 'done') {
          full = ev.text || full
          if (ev.conversationId) setConversationId(ev.conversationId)
          setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: full, pending: false } : m))
          if (sourceMode === 'voice') {
            const tail = chunker.flush()
            if (tail.length) { voiceQueueRef.current.push(...tail); voiceMachineRef.current?.beginSpeaking(); speakNextQueued() }
            else if (!speakingVoiceRef.current && voiceQueueRef.current.length === 0) voiceMachineRef.current?.finishThinking()
          }
        } else if (ev.type === 'error') {
          setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: ev.message, pending: false } : m))
          if (sourceMode === 'voice') voiceMachineRef.current?.finishThinking()
        }
      }
      setMessages(prev => prev.map(m => m.id === asstId ? { ...m, pending: false } : m))
      if (sourceMode === 'voice' && !speakingVoiceRef.current && voiceQueueRef.current.length === 0) voiceMachineRef.current?.finishSpeaking()
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: e?.message || 'The tutor is busy right now. Please try again in a few minutes.', pending: false } : m))
        if (sourceMode === 'voice') voiceMachineRef.current?.finishThinking()
      }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  const startVoiceListening = async () => {
    if (!sttSupported) { setVoiceError('Speech recognition is not supported in this browser. You can still type your question.'); return }
    if (!canUseTutor) { pushToast('Sign in and open an accessible lesson to use the tutor.', 'error'); return }
    if (!readMicExplained()) { setShowMicExplain(true); return }
    setVoiceError('')
    const stt = sttRef.current || new BrowserSTT()
    sttRef.current = stt
    stt.onResult((r) => {
      voiceMachineRef.current?.onSpeechResult(r.transcript, r.interim, r.isFinal)
      if (r.isFinal) setEditingVoice(false)
    })
    stt.onError((e) => {
      setVoiceError(e.message)
      if (voiceMachineRef.current?.state === 'listening') voiceMachineRef.current.cancel()
    })
    stt.onEnd(() => {
      if (voiceMachineRef.current?.state === 'listening' && voicePrefs.voiceMode === 'toggle' && !editingVoice) {
        // keep listening in toggle mode until user stops, unless recognition ended unexpectedly
      }
    })
    voiceMachineRef.current?.startListening()
    stt.start({ lang: voicePrefs.sttLang || 'en-NG', continuous: voicePrefs.voiceMode === 'toggle', interimResults: true })
  }

  const stopVoiceListening = () => {
    sttRef.current?.stop()
    voiceMachineRef.current?.stopListening()
  }

  const onMicPress = async () => {
    if (voiceState === 'speaking') { voiceMachineRef.current?.bargeIn(); await startVoiceListening(); return }
    if (voiceState === 'listening') { stopVoiceListening(); return }
    await startVoiceListening()
  }

  const onChip = (chip: typeof CHIPS[number]) => {
    if (chip === 'Quiz me') void send('Quiz me on this lesson. Ask me one question at a time and check my answer.')
    else if (chip === 'Explain simply') void send('Explain this part of the lesson simply.')
    else if (chip === 'Give an example') void send('Give me a clear example related to this lesson.')
    else if (chip === 'Summarise') void send('Summarise the key points of this lesson.')
  }

  const onNew = () => {
    abortRef.current?.abort()
    ttsRef.current.cancel()
    sttRef.current?.abort()
    voiceMachineRef.current?.cancel()
    voiceQueueRef.current = []
    speakingVoiceRef.current = false
    activeVoiceReplyRef.current = false
    setMessages([])
    setConversationId(null)
    setInput('')
    setFeedbackOpen(null)
    setShareCollege(false)
    setFeedbackNote('')
    setVoiceTranscript('')
    setVoiceInterim('')
    setCaptions([])
  }

  const onDelete = async () => {
    if (!conversationId) { onNew(); return }
    try {
      await deleteTutorConversation(conversationId)
      onNew()
      pushToast('Conversation deleted.', 'success')
    } catch (e: any) {
      pushToast(e?.message || 'Could not delete conversation.', 'error')
    }
  }

  const onCopy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); pushToast('Copied.', 'success') } catch { pushToast('Could not copy.', 'error') }
  }

  const onSpeak = (id: string, text: string) => {
    if (speakingId === id) { ttsRef.current.cancel(); setSpeakingId(null); return }
    ttsRef.current.cancel()
    setSpeakingId(id)
    ttsRef.current.speak({
      text,
      rate: voicePrefs.rate,
      voiceURI: voicePrefs.voiceURI || undefined,
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    })
  }

  const onThumb = async (_msgId: string, thumbs: 'up' | 'down') => {
    if (thumbs === 'down') { setFeedbackOpen(_msgId); setShareCollege(false); setFeedbackNote(''); return }
    try {
      await submitTutorFeedback({ conversationId, thumbs: 'up' })
      pushToast('Thanks for the feedback.', 'success')
    } catch { pushToast('Could not send feedback.', 'error') }
  }

  const submitDown = async () => {
    try {
      await submitTutorFeedback({ conversationId, thumbs: 'down', note: feedbackNote || undefined, shareWithCollege: shareCollege })
      pushToast(shareCollege ? 'Feedback shared with the college.' : 'Feedback sent.', 'success')
      setFeedbackOpen(null); setShareCollege(false); setFeedbackNote('')
    } catch { pushToast('Could not send feedback.', 'error') }
  }

  const micLabel = voiceState === 'listening' ? 'Stop listening' : voiceState === 'speaking' ? 'Interrupt and speak' : voiceState === 'thinking' ? 'Thinking' : 'Talk'
  const micDisabled = busy && voiceState !== 'speaking' ? voiceState === 'thinking' : !canUseTutor

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-label="Ask about this lesson">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 md:inset-y-0 md:left-auto md:right-0 md:w-[min(560px,100vw)] bg-[var(--surface)] border-t md:border-t-0 md:border-l border-[var(--border)] shadow-2xl flex flex-col max-h-[90vh] md:max-h-none rounded-t-2xl md:rounded-none">
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <div className="min-w-0">
            <p className="font-semibold text-[var(--ink)] flex items-center gap-2"><Bot size={18} className="text-[var(--accent-text)]" /> Ask about this lesson</p>
            <p className="text-xs text-slate-500 truncate">{lessonTitle}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setShowVoiceSettings(v => !v)} className="h-9 w-9 rounded-lg hover:bg-[var(--surface-2)] inline-flex items-center justify-center" title="Voice settings"><Settings size={16} /></button>
            <button onClick={onNew} className="h-9 px-2 rounded-lg hover:bg-[var(--surface-2)] text-sm inline-flex items-center gap-1" title="New conversation"><Plus size={16} />New</button>
            <button onClick={onDelete} className="h-9 w-9 rounded-lg hover:bg-[var(--surface-2)] inline-flex items-center justify-center" title="Delete conversation"><Trash2 size={16} /></button>
            <button onClick={onClose} className="h-9 w-9 rounded-lg hover:bg-[var(--surface-2)] inline-flex items-center justify-center" aria-label="Close"><X size={18} /></button>
          </div>
        </div>

        {showVoiceSettings && (
          <div className="border-b border-[var(--border)] p-4 bg-[var(--surface-2)] space-y-3 text-sm">
            <div className="font-medium">Voice settings</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">Recognition language
                <select className="mt-1 w-full h-9 border border-[var(--border)] rounded px-2" value={voicePrefs.sttLang} onChange={e => setVoicePrefs(p => ({ ...p, sttLang: e.target.value }))}>
                  <option value="en-NG">English (Nigeria)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </label>
              <label className="block">Voice mode
                <select className="mt-1 w-full h-9 border border-[var(--border)] rounded px-2" value={voicePrefs.voiceMode} onChange={e => setVoicePrefs(p => ({ ...p, voiceMode: e.target.value === 'toggle' ? 'toggle' : 'push_to_talk' }))}>
                  <option value="push_to_talk">Push to talk (default)</option>
                  <option value="toggle">Tap to toggle conversation</option>
                </select>
              </label>
              <label className="block">Speech speed ({voicePrefs.rate.toFixed(2)}x)
                <input type="range" min={0.75} max={1.5} step={0.05} value={voicePrefs.rate} onChange={e => setVoicePrefs(p => ({ ...p, rate: Number(e.target.value) }))} className="w-full" />
              </label>
              <label className="block">Persona
                <select className="mt-1 w-full h-9 border border-[var(--border)] rounded px-2" value={persona} onChange={e => setPersona(e.target.value as TutorPersona)}>
                  <option value="calm_teacher">Calm teacher</option>
                  <option value="direct_coach">Direct coach</option>
                  <option value="exam_prep">Exam prep</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={voicePrefs.autoSendOnSilence} onChange={e => setVoicePrefs(p => ({ ...p, autoSendOnSilence: e.target.checked }))} /> Auto-send after silence</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={voicePrefs.captions} onChange={e => setVoicePrefs(p => ({ ...p, captions: e.target.checked }))} /> Captions on</label>
            </div>
            <div className="flex gap-2">
              <button className="h-9 px-3 rounded border border-[var(--border)]" onClick={() => ttsRef.current.speak({ text: 'Hello, this is your tutor voice test.', rate: voicePrefs.rate, voiceURI: voicePrefs.voiceURI || undefined })}>Test voice</button>
              <button className="h-9 px-3 rounded border border-[var(--border)]" onClick={() => setVoicePrefs({ ...DEFAULT_VOICE_PREFS })}>Reset defaults</button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto p-4 space-y-4">
          {!messages.length && (
            <div className="text-sm text-[var(--muted)] space-y-3">
              <p>Ask about this lesson. I'll use the lesson content to help you learn.</p>
              <div className="flex flex-wrap gap-2">
                {CHIPS.map(c => <button key={c} onClick={() => onChip(c)} className="px-3 py-1.5 rounded-full border border-[var(--border)] hover:bg-[var(--surface-2)] text-sm">{c}</button>)}
              </div>
            </div>
          )}
          {messages.map(m => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-2)] text-[var(--ink)]'}`}>
                {m.content || (m.pending ? <span className="inline-flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin" />Thinking�?�</span> : '')}
                {m.role === 'assistant' && !m.pending && m.content && (
                  <div className="mt-2 flex flex-wrap items-center gap-1 text-[var(--muted)]">
                    <button onClick={() => onCopy(m.content)} className="h-7 px-2 rounded hover:bg-slate-200 inline-flex items-center gap-1"><Copy size={13} />Copy</button>
                    <button onClick={() => onSpeak(m.id, m.content)} className="h-7 px-2 rounded hover:bg-slate-200 inline-flex items-center gap-1"><Volume2 size={13} />{speakingId === m.id ? 'Stop' : 'Read aloud'}</button>
                    <button onClick={() => onThumb(m.id, 'up')} className="h-7 w-7 rounded hover:bg-slate-200 inline-flex items-center justify-center" aria-label="Thumbs up"><ThumbsUp size={13} /></button>
                    <button onClick={() => onThumb(m.id, 'down')} className="h-7 w-7 rounded hover:bg-slate-200 inline-flex items-center justify-center" aria-label="Thumbs down"><ThumbsDown size={13} /></button>
                  </div>
                )}
                {feedbackOpen === m.id && (
                  <div className="mt-2 border border-[var(--border)] rounded-lg bg-[var(--surface)] p-2 text-[var(--muted)] space-y-2">
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={shareCollege} onChange={e=>setShareCollege(e.target.checked)} /> Share this conversation with the college (optional)</label>
                    <textarea className="w-full border border-[var(--border)] rounded px-2 py-1 text-xs" rows={2} value={feedbackNote} onChange={e=>setFeedbackNote(e.target.value)} placeholder="Optional note" />
                    <div className="flex gap-2"><button onClick={submitDown} className="h-7 px-2 rounded bg-slate-900 text-white text-xs">Send feedback</button><button onClick={()=>setFeedbackOpen(null)} className="h-7 px-2 rounded border border-[var(--border)] text-xs">Cancel</button></div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {(voiceState !== 'idle' || voiceTranscript || voiceInterim || voiceError) && (
            <div className="rounded-xl border border-indigo-200 bg-[var(--surface-2)] p-3 text-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-medium text-indigo-900">Voice: {voiceState === 'listening' ? 'Listening' : voiceState === 'thinking' ? 'Thinking' : voiceState === 'speaking' ? 'Speaking' : 'Idle'}</div>
                {voiceState === 'speaking' && <button className="text-xs px-2 py-1 rounded border border-[var(--accent)]" onClick={() => { voiceMachineRef.current?.bargeIn(); void startVoiceListening() }}>Interrupt</button>}
              </div>
              {(voiceTranscript || voiceInterim) && (
                <div>
                  <label className="text-xs text-[var(--muted)]">Transcript (edit before sending)</label>
                  <textarea
                    className="mt-1 w-full border border-[var(--border)] rounded px-2 py-1 text-sm bg-[var(--surface)]"
                    rows={2}
                    value={voiceTranscript + (voiceInterim ? (voiceTranscript ? ' ' : '') + voiceInterim : '')}
                    onFocus={() => { setEditingVoice(true); voiceMachineRef.current?.beginEdit() }}
                    onChange={e => { setEditingVoice(true); voiceMachineRef.current?.beginEdit(); setVoiceTranscript(e.target.value); setVoiceInterim('') }}
                  />
                  <div className="flex gap-2 mt-2">
                    <button className="h-8 px-3 rounded bg-[var(--accent)] text-white text-xs" onClick={() => { setEditingVoice(false); voiceMachineRef.current?.submitTranscript() }} disabled={!voiceTranscript.trim()}>Send</button>
                    <button className="h-8 px-3 rounded border border-[var(--border)] text-xs" onClick={() => { sttRef.current?.abort(); voiceMachineRef.current?.cancel(); setVoiceTranscript(''); setVoiceInterim(''); setEditingVoice(false) }}>Cancel</button>
                  </div>
                  {voicePrefs.autoSendOnSilence && !editingVoice && <p className="text-[11px] text-slate-500 mt-1">Auto-send after silence is on. Tap the transcript to edit before sending.</p>}
                </div>
              )}
              {voicePrefs.captions && captions.length > 0 && voiceState === 'speaking' && (
                <div className="text-xs text-[var(--muted)] bg-[var(--surface)] border border-indigo-100 rounded p-2">Caption: {captions[captions.length - 1]}</div>
              )}
              {voiceError && <div className="text-xs text-rose-700">{voiceError}</div>}
              {onResumeReading && voiceState === 'idle' && messages.length > 0 && <button className="text-xs text-[var(--accent-text)] underline" onClick={onResumeReading}>Resume reading from where we stopped</button>}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="p-3 border-t border-[var(--border)] space-y-2">
          <div className="flex flex-wrap gap-2">
            {CHIPS.map(c => <button key={c} onClick={() => onChip(c)} className="px-2.5 py-1 rounded-full border border-[var(--border)] hover:bg-[var(--surface-2)] text-xs">{c}</button>)}
          </div>
          <div className="flex gap-2 items-end">
            <button
              onClick={() => void onMicPress()}
              disabled={micDisabled || voiceState === 'thinking'}
              className={`h-11 w-11 rounded-xl inline-flex items-center justify-center border ${voiceState === 'listening' ? 'bg-rose-600 text-white border-rose-600' : voiceState === 'speaking' ? 'bg-amber-500 text-white border-amber-500' : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border)]'} disabled:opacity-50`}
              aria-label={micLabel}
              title={micLabel}
            >
              {voiceState === 'listening' ? <Square size={16} /> : voiceState === 'speaking' ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input, 'text') } }}
              placeholder="Ask about this lesson�?�"
              className="flex-1 min-h-[44px] max-h-32 resize-y rounded-xl border border-[var(--border)] px-3 py-2 text-sm"
              disabled={busy || !canUseTutor}
            />
            <button onClick={() => void send(input, 'text')} disabled={busy || !input.trim() || !canUseTutor} className="h-11 w-11 rounded-xl bg-[var(--accent)] text-white inline-flex items-center justify-center disabled:opacity-50" aria-label="Send">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            </button>
          </div>
          {!sttSupported && <p className="text-xs text-slate-500">Speech recognition is not supported in this browser. You can still type your question.</p>}
          {!canUseTutor && <p className="text-xs text-amber-700">Sign in and use an accessible lesson to ask the tutor.</p>}
          <p className="text-[11px] text-slate-500">The tutor uses this lesson content. It may be wrong �?" check important points.</p>
        </div>

        {showMicExplain && (
          <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-10">
            <div className="bg-[var(--surface)] rounded-xl max-w-md w-full p-4 space-y-3 shadow-xl">
              <h3 className="font-semibold text-[var(--ink)]">Microphone access</h3>
              <p className="text-sm text-[var(--muted)]">To talk to your tutor, your browser will ask for microphone permission. Audio is used for speech recognition and is not stored by CCTSRC. You can still type if you prefer.</p>
              <p className="text-xs text-slate-500">If you use browser speech recognition, your browser vendor may process audio according to their privacy policy.</p>
              <div className="flex gap-2 justify-end">
                <button className="h-9 px-3 rounded border border-[var(--border)] text-sm" onClick={() => setShowMicExplain(false)}>Not now</button>
                <button className="h-9 px-3 rounded bg-[var(--accent)] text-white text-sm" onClick={async () => { writeMicExplained(); setShowMicExplain(false); await startVoiceListening() }}>Continue</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
