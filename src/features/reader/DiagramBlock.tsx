import type { Block } from '../../types'

type DiagramBlockType = Extract<Block, { type: 'diagram' }>

/** Sanitise an uploaded SVG before it is stored or rendered. */
export function sanitizeSvg(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son\w+\s*=\s*(['"])[^'"]*\1/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/<image[^>]+href\s*=\s*(['"])javascript:[^'"]*\1[^>]*>/gi, '')
}

export const DIAGRAM_TEMPLATES = ['timeline', 'comparison', 'concept-map', 'cycle'] as const

/** Built-in diagrams are generated from structured data — no rainbow gradients. */
export function DiagramBlock({ block }: { block: DiagramBlockType }) {
  const items = (block.items || []).filter(i => i && String(i.label || '').trim())
  const caption = String(block.caption || '').trim()
  const alt = String(block.alt || '').trim()

  if (!block.template && block.imageUrl) {
    return (
      <figure className="my-6 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        <img src={block.imageUrl} alt={alt || caption || 'Lesson diagram'} className="w-full object-contain" />
        {caption && <figcaption className="border-t border-[var(--border)] px-4 py-2 text-sm text-[var(--muted)]">{caption}</figcaption>}
      </figure>
    )
  }

  const cells = items.length ? items : [{ label: 'Add structured items in the editor', text: '' }]
  return (
    <figure className="my-6 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]" role="img" aria-label={alt || caption || 'Lesson diagram'} data-testid="diagram-block">
      <div className="border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
        {block.template === 'comparison' ? 'Comparison' : block.template === 'concept-map' ? 'Concept map' : block.template === 'cycle' ? 'Cycle' : 'Timeline'}
      </div>
      <DiagramBody template={block.template || 'timeline'} items={cells} />
      {caption && <figcaption className="border-t border-[var(--border)] px-4 py-2 text-sm text-[var(--muted)]">{caption}</figcaption>}
    </figure>
  )
}

function DiagramBody({ template, items }: { template: string; items: { label: string; text?: string }[] }) {
  if (template === 'comparison') {
    return (
      <div className="grid gap-px bg-[var(--border)] sm:grid-cols-2" aria-hidden>
        {items.map((it, i) => (
          <div key={i} className="bg-[var(--surface)] p-4">
            <div className="mb-1 text-sm font-semibold text-[var(--ink)]">{it.label}</div>
            <div className="text-sm text-[var(--muted)]">{it.text || '—'}</div>
          </div>
        ))}
      </div>
    )
  }
  if (template === 'cycle') {
    return (
      <ol className="flex flex-wrap items-center gap-2 p-4 text-sm" aria-hidden>
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="rounded-full border border-[var(--accent)] bg-[var(--surface-2)] px-3 py-1.5 font-medium text-[var(--ink)]">{it.label}</span>
            {i < items.length - 1 && <span className="text-[var(--accent-text)]" aria-hidden>→</span>}
          </li>
        ))}
      </ol>
    )
  }
  if (template === 'concept-map') {
    return (
      <div className="p-4" aria-hidden>
        <div className="mx-auto mb-4 w-fit rounded-lg bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white">{items[0]?.label}</div>
        <div className="grid gap-2 sm:grid-cols-3">
          {items.slice(1).map((it, i) => (
            <div key={i} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm">
              <div className="font-medium text-[var(--ink)]">{it.label}</div>
              {it.text && <div className="mt-1 text-[var(--muted)]">{it.text}</div>}
            </div>
          ))}
        </div>
      </div>
    )
  }
  return (
    <ol className="relative space-y-3 p-4 pl-8" aria-hidden>
      {items.map((it, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-6 top-1.5 h-3 w-3 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)]" />
          {i < items.length - 1 && <span className="absolute -left-[1.15rem] top-5 h-[calc(100%+0.75rem)] w-px bg-[var(--border)]" />}
          <div className="text-sm font-semibold text-[var(--ink)]">{it.label}</div>
          {it.text && <div className="text-sm text-[var(--muted)]">{it.text}</div>}
        </li>
      ))}
    </ol>
  )
}
