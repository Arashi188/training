import { useEffect, useState } from 'react'
import { Check, Loader2, Trash2 } from 'lucide-react'
import { listNotes, saveNote, setNoteShared, deleteNote, type ReflectionNote } from '../../lib/api/notes'
import { useLmsStore } from '../../store/useLmsStore'

/** Autosaved, learner-private reflection notes for one chapter. */
export function ReflectionNotes({ courseKey, chapterId, lessonId }: { courseKey: string; chapterId: string; lessonId?: string }) {
  const [notes, setNotes] = useState<ReflectionNote[]>([])
  const [body, setBody] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')
  const pushToast = useLmsStore(s => s.pushToast)

  useEffect(() => {
    let cancelled = false
    listNotes(courseKey, chapterId).then(n => { if (!cancelled) setNotes(n) }).catch(() => {})
    return () => { cancelled = true }
  }, [courseKey, chapterId])

  useEffect(() => {
    if (!body.trim()) return
    setStatus('saving')
    const t = setTimeout(async () => {
      try {
        const saved = await saveNote({ courseKey, chapterId, lessonId, body: body.trim(), shared: false })
        setNotes(prev => [...prev.filter(n => n.chapterId !== chapterId), saved])
        setStatus('saved')
      } catch (e: any) {
        setStatus('error'); setError(e?.message || 'Could not save your note yet. It will sync when you are back online.')
      }
    }, 800)
    return () => clearTimeout(t)
  }, [body, courseKey, chapterId, lessonId])

  const existing = notes.find(n => n.chapterId === chapterId)

  return (
    <section className="my-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5" data-testid="reflection-notes">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-[var(--ink)]">Reflection notes</h2>
          <p className="text-xs text-[var(--muted)]">Private to you. Nothing is shared unless you choose to share a note.</p>
        </div>
        <span className="text-xs text-[var(--muted)] inline-flex items-center gap-1" aria-live="polite">
          {status === 'saving' && <><Loader2 size={13} className="animate-spin" /> Saving…</>}
          {status === 'saved' && <><Check size={13} /> Saved</>}
          {status === 'error' && 'Not synced yet'}
        </span>
      </div>
      <textarea
        aria-label="Reflection note"
        value={body || existing?.body || ''}
        onChange={e => { setBody(e.target.value); setStatus('saving') }}
        rows={3}
        placeholder="What did you learn? How does it apply in your context?"
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm"
      />
      {error && <p className="mt-1 text-xs text-amber-700">{error}</p>}
      {existing && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
            <input type="checkbox" checked={existing.shared}
              onChange={async e => {
                const next = e.target.checked
                setNotes(prev => prev.map(n => n.id === existing.id ? { ...n, shared: next } : n))
                try { await setNoteShared(courseKey, existing.id, next) } catch { pushToast('Could not update sharing. Please retry.', 'error') }
              }} />
            Share with instructors
          </label>
          <button onClick={async () => {
            setNotes(prev => prev.filter(n => n.id !== existing.id)); setBody('')
            try { await deleteNote(courseKey, existing.id) } catch { pushToast('Could not delete the note.', 'error') }
          }} className="inline-flex items-center gap-1 text-xs text-rose-700 hover:underline" aria-label="Delete note"><Trash2 size={14} /> Delete</button>
        </div>
      )}
    </section>
  )
}
