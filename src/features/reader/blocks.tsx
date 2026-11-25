import { useState } from 'react'
import { Copy, Check, Lightbulb, Info, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import type { Block, Quiz } from '../../types'
import { useLmsStore } from '../../store/useLmsStore'
import { DiagramBlock } from './DiagramBlock'

export function renderInline(text: string) {
  // simple inline parser for **bold**, *italic*, `code`, [text](url)
  const parts: any[] = []
  let i = 0
  const s = text
  const push = (n: any) => parts.push(n)
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let m: RegExpExecArray | null; let last = 0
  while ((m = re.exec(s))) {
    if (m.index > last) push(s.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) push(<strong key={i++}>{tok.slice(2,-2)}</strong>)
    else if (tok.startsWith('*')) push(<em key={i++}>{tok.slice(1,-1)}</em>)
    else if (tok.startsWith('`')) push(<code key={i++} className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-slate-800 text-[0.9em]">{tok.slice(1,-1)}</code>)
    else if (tok.startsWith('[')) { const mm = tok.match(/\[([^\]]+)\]\(([^)]+)\)/); if (mm) push(<a key={i++} href={mm[2]} className="text-[var(--accent-text)] underline" target="_blank" rel="noreferrer">{mm[1]}</a>); else push(tok) }
    last = m.index + tok.length
  }
  if (last < s.length) push(s.slice(last))
  return parts
}

type SentenceSpan = { id: string; display: string }
type SpeechCtx = {
  currentSentId?: string | null
  onListenFrom?: (blockIndex: number, sentenceId?: string) => void
  /** sentence spans for this block (in order) */
  sentences?: SentenceSpan[]
  quizActive?: boolean
}

function splitDisplaySentences(text: string): string[] {
  const s = (text || '').replace(/\s+/g, ' ').trim()
  if (!s) return []
  const parts = s.match(/[^.!?]+[.!?]+(?:["')\]]+)?|[^.!?]+$/g) || [s]
  return parts.map(p => p.trim()).filter(Boolean)
}

function SentenceText({ text, sentences, currentSentId }: { text: string; sentences?: SentenceSpan[]; currentSentId?: string | null }) {
  if (!sentences || sentences.length === 0) return <>{renderInline(text)}</>
  // Try to segment source text into same number of sentences for inline rendering; if counts differ, keep original text and highlight the block when any of its sentences is active.
  const rawSegs = splitDisplaySentences(text)
  const useRaw = rawSegs.length === sentences.length
  if (!useRaw) {
    const active = !!(currentSentId && sentences.some(s => s.id === currentSentId))
    const activeId = currentSentId && sentences.some(s => s.id === currentSentId) ? currentSentId : sentences[0]?.id
    return (
      <span data-sent-id={activeId} className={active ? 'bg-amber-100 rounded px-0.5 -mx-0.5 transition-colors' : 'transition-colors'}>
        {renderInline(text)}
      </span>
    )
  }
  return (
    <>
      {sentences.map((s, i) => {
        const active = currentSentId === s.id
        return (
          <span key={s.id} data-sent-id={s.id} className={active ? 'bg-amber-100 rounded px-0.5 -mx-0.5 transition-colors' : 'transition-colors'}>
            {renderInline(rawSegs[i])}{i < sentences.length - 1 ? ' ' : ''}
          </span>
        )
      })}
    </>
  )
}

export function BlockView({ block, index = 0, speech }: { block: Block; index?: number; speech?: SpeechCtx }) {
  const currentSentId = speech?.currentSentId
  const onListenFrom = speech?.onListenFrom
  const clickable = !!onListenFrom
  const listenProps = clickable ? {
    role: 'button' as const,
    tabIndex: 0,
    onClick: () => onListenFrom?.(index, speech?.sentences?.[0]?.id),
    onKeyDown: (e: any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onListenFrom?.(index, speech?.sentences?.[0]?.id) } },
    title: 'Click to listen from here',
  } : {}
  const clickableCls = clickable ? ' cursor-pointer rounded-lg hover:bg-[var(--surface-2)]/40 focus:outline-none focus:ring-2 focus:ring-indigo-200' : ''
  if (block.type === 'heading') {
    const Tag = block.level === 2 ? 'h2' : 'h3'
    const cls = block.level === 2 ? 'text-2xl font-semibold text-[var(--ink)] mt-10 mb-3 scroll-mt-24' : 'text-xl font-semibold text-[var(--ink)] mt-8 mb-2 scroll-mt-24'
    const id = slugify(block.text)
    const sent = speech?.sentences?.[0]
    const active = sent && currentSentId === sent.id
    return <Tag id={id} data-sent-id={sent?.id} className={`${cls}${clickableCls}${active ? ' bg-amber-100' : ''}`} {...(clickable ? listenProps : {})}>{block.text}</Tag>
  }
  if (block.type === 'paragraph') return (
    <p className={`my-4 text-[var(--muted)]${clickableCls}`} {...listenProps}>
      <SentenceText text={block.text} sentences={speech?.sentences} currentSentId={currentSentId} />
    </p>
  )
  if (block.type === 'list') {
    const Tag: any = block.style === 'numbered' ? 'ol' : 'ul'
    // For lists, treat each item as a sentence span if counts match; otherwise render whole list as one clickable block.
    const items = block.items || []
    const sents = speech?.sentences || []
    const perItem = sents.length === items.length
    return (
      <Tag className={`my-4 pl-6 space-y-1 text-[var(--muted)] ${block.style==='numbered'?'list-decimal':'list-disc'}${!perItem && clickableCls ? clickableCls : ''}`} {...(!perItem ? listenProps : {})}>
        {items.map((it,i)=>{
          const sent = perItem ? sents[i] : undefined
          const active = sent && currentSentId === sent.id
          const liProps = perItem && clickable ? {
            role: 'button' as const, tabIndex: 0,
            onClick: () => onListenFrom?.(index, sent?.id),
            onKeyDown: (e: any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onListenFrom?.(index, sent?.id) } },
          } : {}
          return <li key={i} data-sent-id={sent?.id} className={`${active ? 'bg-amber-100 rounded' : ''}${perItem && clickable ? ' cursor-pointer hover:bg-[var(--surface-2)]/40' : ''}`} {...liProps}>{perItem ? <SentenceText text={it} sentences={sent ? [sent] : undefined} currentSentId={currentSentId} /> : renderInline(it)}</li>
        })}
      </Tag>
    )
  }
  if (block.type === 'takeaway') return (
    <div className={`my-6 rounded-xl border-l-4 border-amber-500 bg-amber-50 p-4${clickableCls}`} {...listenProps}>
      <div className="flex items-center gap-2 font-semibold text-amber-900 mb-1"><Lightbulb size={18}/> Key takeaway</div>
      <p className="text-amber-950"><SentenceText text={block.text} sentences={speech?.sentences} currentSentId={currentSentId} /></p>
    </div>
  )
  if (block.type === 'note') {
    const map = {
      info: { icon: Info, box: 'bg-sky-50 border-sky-200 text-sky-900', title: 'Info' },
      warning: { icon: AlertTriangle, box: 'bg-amber-50 border-amber-200 text-amber-900', title: 'Warning' },
      tip: { icon: Lightbulb, box: 'bg-emerald-50 border-emerald-200 text-emerald-900', title: 'Tip' },
    }[block.variant]
    const Icon = map.icon
    return <div className={`my-6 rounded-xl border p-4 ${map.box}${clickableCls}`} {...listenProps}><div className="flex items-center gap-2 font-semibold mb-1"><Icon size={18}/> {block.title || map.title}</div><p className="text-sm leading-relaxed"><SentenceText text={block.text} sentences={speech?.sentences} currentSentId={currentSentId} /></p></div>
  }
  if (block.type === 'code') return <CodeBlock language={block.language} filename={block.filename} code={block.code} />
  if (block.type === 'diagram') return <div {...listenProps} className={clickableCls}><DiagramBlock block={block} /></div>
  if (block.type === 'quiz') return <QuizBlock quiz={block.quiz} />
  if (block.type === 'divider') return <hr className="my-8 border-[var(--border)]" />
  return null
}

function CodeBlock({ language, filename, code }: { language: string; filename?: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(code) } catch { const t=document.createElement('textarea'); t.value=code; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t) } setCopied(true); setTimeout(()=>setCopied(false),1500) }
  return (
    <div className="my-6 rounded-xl border border-[var(--border)] overflow-hidden bg-[var(--surface-2)]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--muted)]">
        <div className="flex items-center gap-2"><span className="font-medium uppercase tracking-wide text-[var(--muted)]">{language}</span>{filename && <span className="text-slate-500">{filename}</span>}</div>
        <button onClick={copy} className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[var(--surface-2)] text-[var(--muted)]">{copied? <><Check size={14}/> Copied</> : <><Copy size={14}/> Copy</>}</button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm leading-relaxed text-slate-800"><code>{code}</code></pre>
    </div>
  )
}

export function QuizBlock({ quiz }: { quiz: Quiz }) {
  const ans = useLmsStore(s => s.quizAnswers[quiz.id])
  const setAns = useLmsStore(s => s.setQuizAnswer)
  const [local, setLocal] = useState<string[]>(ans?.selectedIds ?? [])
  const checked = ans?.checked
  const selected = checked ? (ans?.selectedIds ?? []) : local
  const toggle = (id: string) => {
    if (checked) return
    if (quiz.type === 'multi') setLocal(prev => prev.includes(id) ? prev.filter(x=>x!==id) : [...prev, id])
    else {
      const next = [id]; setLocal(next); const correct = same(next, quiz.correctIds); setAns(quiz.id, { selectedIds: next, checked: true, correct })
    }
  }
  const check = () => { const correct = same(selected, quiz.correctIds); setAns(quiz.id, { selectedIds: selected, checked: true, correct }) }
  const reset = () => { setLocal([]); setAns(quiz.id, { selectedIds: [], checked: false }) }
  const optionState = (id: string) => {
    if (!checked) return selected.includes(id) ? 'selected' : 'idle'
    const isCorrect = quiz.correctIds.includes(id)
    const isSel = (ans?.selectedIds ?? []).includes(id)
    if (isCorrect) return 'correct'
    if (isSel && !isCorrect) return 'incorrect'
    return 'idle'
  }
  return (
    <div className="my-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-text)] mb-2">Knowledge Check</div>
      <p className="font-medium text-[var(--ink)] mb-3">{quiz.question}</p>
      <div className="space-y-2" role={quiz.type==='multi'?'group':'radiogroup'} aria-label="Answer options">
        {quiz.options.map(o=>{
          const st = optionState(o.id)
          const cls = st==='correct' ? 'border-emerald-300 bg-emerald-50' : st==='incorrect' ? 'border-rose-300 bg-rose-50' : st==='selected' ? 'border-indigo-400 bg-[var(--surface-2)]' : 'border-[var(--border)] hover:bg-[var(--surface-2)]'
          return (
            <button key={o.id} type="button" onClick={()=>toggle(o.id)} disabled={!!checked} className={`w-full text-left p-3 rounded-lg border flex items-start gap-2 ${cls} disabled:cursor-default`}>
              <span className="mt-0.5">{st==='correct'?<CheckCircle2 size={18} className="text-emerald-600"/>: st==='incorrect'?<XCircle size={18} className="text-rose-600"/>:<span className={`inline-block h-4 w-4 rounded-full border ${selected.includes(o.id)?'border-[var(--accent)] bg-[var(--accent)]':'border-slate-400'}`}/>}</span>
              <span className="text-slate-800">{o.text}</span>
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 items-center">
        {quiz.type==='multi' && !checked && <button onClick={check} disabled={selected.length===0} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white text-sm hover:bg-[var(--accent-hover)] disabled:opacity-50">Check answer</button>}
        {checked && <><span className={`inline-flex items-center gap-1 text-sm font-medium ${ans?.correct?'text-emerald-700':'text-rose-700'}`}>{ans?.correct? <><CheckCircle2 size={16}/> Correct</> : <><XCircle size={16}/> Not quite</>}</span>
          <button onClick={reset} className="h-9 px-3 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--surface-2)]">Try again</button></>}
      </div>
      {checked && <div className="mt-3 p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--muted)]"><span className="font-medium">Explanation: </span>{quiz.explanation}</div>}
    </div>
  )
}

function same(a: string[], b: string[]) { if (a.length!==b.length) return false; const A=[...a].sort(), B=[...b].sort(); return A.every((v,i)=>v===B[i]) }
export function slugify(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') }
