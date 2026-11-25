import { Link } from 'react-router-dom'
import { PhotoSlot } from '../ui/PhotoSlot'

export type HomeNewsItem = { title: string; to: string; date?: string; category?: string; excerpt?: string; image?: string; is_sample?: boolean }

export function NewsCard({ item, filename, demoMode }: { item: HomeNewsItem; filename?: string; demoMode?: boolean }) {
  // Public UI must not show "Sample" when VITE_DEMO_MODE is false. is_sample tracked for admin/README only.
  void item.is_sample; void demoMode
  return (
    <Link to={item.to} className="group bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden hover:shadow-sm transition-shadow">
      <PhotoSlot alt={item.title} filename={filename} aspect="16/9" motif="book" className="rounded-none" />
      <div className="p-5">
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
          {item.category && <span className="font-medium text-[#0b2a4a]">{item.category}</span>}
          {item.date && <span>{item.date}</span>}
        </div>
        <h3 className="font-semibold text-[var(--ink)] mb-2 group-hover:text-[#0b2a4a]">{item.title}</h3>
        {item.excerpt && <p className="text-sm text-[var(--muted)] leading-relaxed">{item.excerpt}</p>}
      </div>
    </Link>
  )
}
