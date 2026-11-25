import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { brand, waLink } from '../../config/brand'

export function CtaBand() {
  return (
    <section className="relative overflow-hidden bg-[var(--ink)] text-white rounded-3xl">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(212,160,23,0.25),transparent_55%)]" />
      <div className="relative px-6 py-12 md:px-12 md:py-16 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div className="max-w-2xl">
          <p className="text-[var(--accent)] font-medium mb-2">Take the next step</p>
          <h2 className="font-display font-semibold mb-3" style={{ fontSize: 'clamp(2rem, 3.2vw, 2.75rem)', lineHeight: 1.15 }}>Ready to answer your calling?</h2>
          <p className="text-slate-200 text-lg">Begin your application or explore programmes at your pace. Our admissions team is here to help you find the right path.</p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-200">
            <a href={waLink()} target="_blank" rel="noreferrer" className="hover:text-white underline decoration-white/30">Chat on WhatsApp</a>
            <a href={`mailto:${brand.email}`} className="inline-flex items-center gap-2 hover:text-white underline decoration-white/30"><Mail size={16}/> {brand.email}</a>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
          <Link to="/admissions/apply" className="h-12 px-6 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-[#0b2a4a] font-semibold hover:brightness-110">Apply now</Link>
          <Link to="/programmes" className="h-12 px-6 inline-flex items-center justify-center rounded-lg border border-white/40 text-white hover:bg-white/10">Explore programmes</Link>
        </div>
      </div>
    </section>
  )
}
