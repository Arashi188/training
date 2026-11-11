import { useState } from 'react'
import { Copy, Check, Lightbulb, Info, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import type { Block, Quiz } from '../../types'
import { useLmsStore } from '../../store/useLmsStore'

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
    else if (tok.startsWith('`')) push(<code key={i++} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[0.9em]">{tok.slice(1,-1)}</code>)
    else if (tok.startsWith('[')) { const mm = tok.match(/\[([^\]]+)\]\(([^)]+)\)/); if (mm) push(<a key={i++} href={mm[2]} className="text-indigo-700 underline" target="_blank" rel="noreferrer">{mm[1]}</a>); else push(tok) }
    last = m.index + tok.length
  }
  if (last < s.length) push(s.slice(last))
  return parts
}

export function BlockView({ block }: { block: Block; index?: number }) {
  if (block.type === 'heading') {
    const Tag = block.level === 2 ? 'h2' : 'h3'
    const cls = block.level === 2 ? 'text-2xl font-semibold text-slate-900 mt-10 mb-3 scroll-mt-24' : 'text-xl font-semibold text-slate-900 mt-8 mb-2 scroll-mt-24'
    const id = slugify(block.text)
    return <Tag id={id} className={cls}>{block.text}</Tag>
  }
  if (block.type === 'paragraph') return <p className="my-4 text-slate-700">{renderInline(block.text)}</p>
  if (block.type === 'list') {
    const Tag: any = block.style === 'numbered' ? 'ol' : 'ul'
    return <Tag className={`my-4 pl-6 space-y-1 text-slate-700 ${block.style==='numbered'?'list-decimal':'list-disc'}`}>{block.items.map((it,i)=><li key={i}>{renderInline(it)}</li>)}</Tag>
  }
  if (block.type === 'takeaway') return (
    <div className="my-6 rounded-xl border-l-4 border-amber-500 bg-amber-50 p-4">
      <div className="flex items-center gap-2 font-semibold text-amber-900 mb-1"><Lightbulb size={18}/> Key takeaway</div>
      <p className="text-amber-950">{renderInline(block.text)}</p>
    </div>
  )
  if (block.type === 'note') {
    const map = {
      info: { icon: Info, box: 'bg-sky-50 border-sky-200 text-sky-900', title: 'Info' },
      warning: { icon: AlertTriangle, box: 'bg-amber-50 border-amber-200 text-amber-900', title: 'Warning' },
      tip: { icon: Lightbulb, box: 'bg-emerald-50 border-emerald-200 text-emerald-900', title: 'Tip' },
    }[block.variant]
    const Icon = map.icon
    return <div className={`my-6 rounded-xl border p-4 ${map.box}`}><div className="flex items-center gap-2 font-semibold mb-1"><Icon size={18}/> {block.title || map.title}</div><p className="text-sm leading-relaxed">{renderInline(block.text)}</p></div>
  }
  if (block.type === 'code') return <CodeBlock language={block.language} filename={block.filename} code={block.code} />
  if (block.type === 'quiz') return <QuizBlock quiz={block.quiz} />
  if (block.type === 'divider') return <hr className="my-8 border-slate-200" />
  return null
}

function CodeBlock({ language, filename, code }: { language: string; filename?: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(code) } catch { const t=document.createElement('textarea'); t.value=code; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t) } setCopied(true); setTimeout(()=>setCopied(false),1500) }
  return (
    <div className="my-6 rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-white text-xs text-slate-600">
        <div className="flex items-center gap-2"><span className="font-medium uppercase tracking-wide text-slate-700">{language}</span>{filename && <span className="text-slate-500">{filename}</span>}</div>
        <button onClick={copy} className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 text-slate-700">{copied? <><Check size={14}/> Copied</> : <><Copy size={14}/> Copy</>}</button>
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
    <div className="my-8 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700 mb-2">Knowledge Check</div>
      <p className="font-medium text-slate-900 mb-3">{quiz.question}</p>
      <div className="space-y-2" role={quiz.type==='multi'?'group':'radiogroup'} aria-label="Answer options">
        {quiz.options.map(o=>{
          const st = optionState(o.id)
          const cls = st==='correct' ? 'border-emerald-300 bg-emerald-50' : st==='incorrect' ? 'border-rose-300 bg-rose-50' : st==='selected' ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'
          return (
            <button key={o.id} type="button" onClick={()=>toggle(o.id)} disabled={!!checked} className={`w-full text-left p-3 rounded-lg border flex items-start gap-2 ${cls} disabled:cursor-default`}>
              <span className="mt-0.5">{st==='correct'?<CheckCircle2 size={18} className="text-emerald-600"/>: st==='incorrect'?<XCircle size={18} className="text-rose-600"/>:<span className={`inline-block h-4 w-4 rounded-full border ${selected.includes(o.id)?'border-indigo-600 bg-indigo-600':'border-slate-400'}`}/>}</span>
              <span className="text-slate-800">{o.text}</span>
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 items-center">
        {quiz.type==='multi' && !checked && <button onClick={check} disabled={selected.length===0} className="h-10 px-4 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700 disabled:opacity-50">Check answer</button>}
        {checked && <><span className={`inline-flex items-center gap-1 text-sm font-medium ${ans?.correct?'text-emerald-700':'text-rose-700'}`}>{ans?.correct? <><CheckCircle2 size={16}/> Correct</> : <><XCircle size={16}/> Not quite</>}</span>
          <button onClick={reset} className="h-9 px-3 rounded-lg border border-slate-300 text-sm hover:bg-slate-50">Try again</button></>}
      </div>
      {checked && <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700"><span className="font-medium">Explanation: </span>{quiz.explanation}</div>}
    </div>
  )
}

function same(a: string[], b: string[]) { if (a.length!==b.length) return false; const A=[...a].sort(), B=[...b].sort(); return A.every((v,i)=>v===B[i]) }
export function slugify(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') }
