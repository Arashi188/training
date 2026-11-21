import { useEffect, useRef, useState } from 'react'
import { Bot, Copy, Loader2, Plus, Send, ThumbsDown, ThumbsUp, Trash2, Volume2, X } from 'lucide-react'
import { createBrowserTTS } from '../../lib/speech/tts'
import { deleteTutorConversation, streamTutorResponse, submitTutorFeedback, type TutorMode, type TutorPersona } from '../../lib/api/tutor'
import { useLmsStore } from '../../store/useLmsStore'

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
}: {
  open: boolean
  onClose: () => void
  lessonId: string
  lessonTitle: string
  focus?: string
  canUseTutor: boolean
}) {
  const pushToast = useLmsStore(s => s.pushToast)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [persona] = useState<TutorPersona>('calm_teacher')
  const [mode] = useState<TutorMode>('text')
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [feedbackOpen, setFeedbackOpen] = useState<string | null>(null)
  const [shareCollege, setShareCollege] = useState(false)
  const [feedbackNote, setFeedbackNote] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const ttsRef = useRef(createBrowserTTS())

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy])
  useEffect(() => () => { abortRef.current?.abort(); ttsRef.current.cancel() }, [])
  useEffect(() => { if (!open) { ttsRef.current.cancel(); setSpeakingId(null) } }, [open])

  const send = async (text: string) => {
    const question = text.trim()
    if (!question || busy) return
    if (!canUseTutor) { pushToast('Sign in and open an accessible lesson to use the tutor.', 'error'); return }
    setInput('')
    setFeedbackOpen(null)
    const userMsg: Msg = { id: uid(), role: 'user', content: question }
    const asstId = uid()
    const asstMsg: Msg = { id: asstId, role: 'assistant', content: '', pending: true }
    setMessages(prev => [...prev, userMsg, asstMsg])
    setBusy(true)
    const ac = new AbortController()
    abortRef.current = ac
    try {
      const payloadMsgs = [...messages, userMsg].slice(-10).map(m => ({ role: m.role, content: m.content }))
      let full = ''
      for await (const ev of streamTutorResponse({ lessonId, messages: payloadMsgs, mode, focus, persona, conversationId, signal: ac.signal })) {
        if (ev.type === 'meta') {
          if (ev.conversationId) setConversationId(ev.conversationId)
        } else if (ev.type === 'delta') {
          full += ev.text
          setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: full, pending: true } : m))
        } else if (ev.type === 'done') {
          full = ev.text || full
          if (ev.conversationId) setConversationId(ev.conversationId)
          setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: full, pending: false } : m))
        } else if (ev.type === 'error') {
          setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: ev.message, pending: false } : m))
        }
      }
      setMessages(prev => prev.map(m => m.id === asstId ? { ...m, pending: false } : m))
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        setMessages(prev => prev.map(m => m.id === asstId ? { ...m, content: e?.message || 'The tutor is busy right now. Please try again in a few minutes.', pending: false } : m))
      }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  const onChip = (chip: typeof CHIPS[number]) => {
    if (chip === 'Quiz me') send('Quiz me on this lesson. Ask me one question at a time and check my answer.')
    else if (chip === 'Explain simply') send('Explain this part of the lesson simply.')
    else if (chip === 'Give an example') send('Give me a clear example related to this lesson.')
    else if (chip === 'Summarise') send('Summarise the key points of this lesson.')
  }

  const onNew = () => {
    abortRef.current?.abort()
    ttsRef.current.cancel()
    setMessages([])
    setConversationId(null)
    setInput('')
    setFeedbackOpen(null)
    setShareCollege(false)
    setFeedbackNote('')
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
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    })
  }

  const onThumb = async (msgId: string, thumbs: 'up' | 'down') => {
    if (thumbs === 'down') { setFeedbackOpen(msgId); setShareCollege(false); setFeedbackNote(''); return }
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

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-label="Ask about this lesson">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 md:inset-y-0 md:left-auto md:right-0 md:w-[min(520px,100vw)] bg-white border-t md:border-t-0 md:border-l border-slate-200 shadow-2xl flex flex-col max-h-[88vh] md:max-h-none rounded-t-2xl md:rounded-none">
        <div className="flex items-center justify-between p-4 border-b border-slate-200">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 flex items-center gap-2"><Bot size={18} className="text-indigo-600" /> Ask about this lesson</p>
            <p className="text-xs text-slate-500 truncate">{lessonTitle}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onNew} className="h-9 px-2 rounded-lg hover:bg-slate-100 text-sm inline-flex items-center gap-1" title="New conversation"><Plus size={16} />New</button>
            <button onClick={onDelete} className="h-9 w-9 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center" title="Delete conversation"><Trash2 size={16} /></button>
            <button onClick={onClose} className="h-9 w-9 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center" aria-label="Close"><X size={18} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-4">
          {!messages.length && (
            <div className="text-sm text-slate-600 space-y-3">
              <p>Ask about this lesson. I’ll use the lesson content to help you learn.</p>
              <div className="flex flex-wrap gap-2">
                {CHIPS.map(c => <button key={c} onClick={() => onChip(c)} className="px-3 py-1.5 rounded-full border border-slate-300 hover:bg-slate-50 text-sm">{c}</button>)}
              </div>
            </div>
          )}
          {messages.map(m => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-900'}`}>
                {m.content || (m.pending ? <span className="inline-flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin" />Thinking…</span> : '')}
                {m.role === 'assistant' && !m.pending && m.content && (
                  <div className="mt-2 flex flex-wrap items-center gap-1 text-slate-600">
                    <button onClick={() => onCopy(m.content)} className="h-7 px-2 rounded hover:bg-slate-200 inline-flex items-center gap-1"><Copy size={13} />Copy</button>
                    <button onClick={() => onSpeak(m.id, m.content)} className="h-7 px-2 rounded hover:bg-slate-200 inline-flex items-center gap-1"><Volume2 size={13} />{speakingId === m.id ? 'Stop' : 'Read aloud'}</button>
                    <button onClick={() => onThumb(m.id, 'up')} className="h-7 w-7 rounded hover:bg-slate-200 inline-flex items-center justify-center" aria-label="Thumbs up"><ThumbsUp size={13} /></button>
                    <button onClick={() => onThumb(m.id, 'down')} className="h-7 w-7 rounded hover:bg-slate-200 inline-flex items-center justify-center" aria-label="Thumbs down"><ThumbsDown size={13} /></button>
                  </div>
                )}
                {feedbackOpen === m.id && (
                  <div className="mt-2 border border-slate-200 rounded-lg bg-white p-2 text-slate-700 space-y-2">
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={shareCollege} onChange={e=>setShareCollege(e.target.checked)} /> Share this conversation with the college (optional)</label>
                    <textarea className="w-full border border-slate-300 rounded px-2 py-1 text-xs" rows={2} value={feedbackNote} onChange={e=>setFeedbackNote(e.target.value)} placeholder="Optional note" />
                    <div className="flex gap-2"><button onClick={submitDown} className="h-7 px-2 rounded bg-slate-900 text-white text-xs">Send feedback</button><button onClick={()=>setFeedbackOpen(null)} className="h-7 px-2 rounded border border-slate-300 text-xs">Cancel</button></div>
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <div className="flex flex-wrap gap-2">
            {CHIPS.map(c => <button key={c} onClick={() => onChip(c)} className="px-2.5 py-1 rounded-full border border-slate-300 hover:bg-slate-50 text-xs">{c}</button>)}
          </div>
          <div className="flex gap-2">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input) } }}
              placeholder="Ask about this lesson…"
              className="flex-1 min-h-[44px] max-h-32 resize-y rounded-xl border border-slate-300 px-3 py-2 text-sm"
              disabled={busy || !canUseTutor}
            />
            <button onClick={() => void send(input)} disabled={busy || !input.trim() || !canUseTutor} className="h-11 w-11 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center disabled:opacity-50" aria-label="Send">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            </button>
          </div>
          {!canUseTutor && <p className="text-xs text-amber-700">Sign in and use an accessible lesson to ask the tutor.</p>}
          <p className="text-[11px] text-slate-500">The tutor uses this lesson content. It may be wrong — check important points.</p>
        </div>
      </div>
    </div>
  )
}
