import { useEffect, useRef, useState } from 'react'
import { X, Handshake, BookOpen, Scale } from 'lucide-react'
import { brand } from '../../config/brand'

/** Replaces the reference spec's confessional "Statement of Faith". */
export function OurApproachModal({ label = 'Our Approach' }: { label?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    return () => { document.removeEventListener('keydown', onKey); previous?.focus() }
  }, [open])

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 px-4 items-center rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]" data-testid="our-approach-open">
        {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setOpen(false)}>
          <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="approach-title"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl outline-none">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">CCTSRC · Interfaith learning</p>
                <h2 id="approach-title" className="font-display text-2xl font-semibold text-[var(--ink)]">Our Approach</h2>
              </div>
              <button onClick={() => setOpen(false)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close"><X size={18} /></button>
            </div>

            <section className="space-y-2 text-sm leading-relaxed text-[var(--muted)]">
              <h3 className="flex items-center gap-2 font-semibold text-[var(--ink)]"><BookOpen size={17} /> Purpose</h3>
              <p>We provide accessible, text-and-image study across world religions and comparative interfaith ethics that is rigorous, reflective, and useful in real community life. Our courses are open to learners of any faith or none: we study traditions descriptively and respectfully, and we invite students to think carefully, compare responsibly, and serve others with dignity.</p>
            </section>

            <section className="mt-5 space-y-2 text-sm leading-relaxed text-[var(--muted)]">
              <h3 className="flex items-center gap-2 font-semibold text-[var(--ink)]"><Handshake size={17} /> Interfaith Ethics Pledge (short form)</h3>
              <ul className="list-disc pl-5 space-y-1">
                <li>Study Christianity, Islam, Judaism, Hinduism, Buddhism, Sikhism, African Traditional Religions, Indigenous Traditions, and other traditions with accuracy and fairness, using each tradition&apos;s own terms where possible.</li>
                <li>Disagree, where disagreements exist, without caricature or contempt; never claim exclusive truth for one community in shared learning spaces.</li>
                <li>Protect the dignity and privacy of every learner; keep reflections private unless a learner chooses to share.</li>
                <li>Flag what is contested, what is devotional, and what is historically documented — especially in interfaith dialogue and comparative ethics.</li>
              </ul>
              <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                <strong className="text-[var(--ink)]">Balanced examples:</strong> a Christian learner might reflect on parables as moral teaching; a Muslim learner on Qur&apos;anic passages about mercy and justice; a Jewish learner on covenant and ethical responsibility; a Hindu learner on dharma; a Buddhist learner on compassion; a Sikh learner on seva; a learner of African Traditional Religion on ancestral respect and communal responsibility; an Indigenous learner on relationship to land and community. Each is presented as that tradition teaches it, not as a claim about the others.
              </p>
            </section>

            <section className="mt-5 space-y-2 text-sm leading-relaxed text-[var(--muted)]">
              <h3 className="flex items-center gap-2 font-semibold text-[var(--ink)]"><Scale size={17} /> Disclosure</h3>
              <p>{brand.accreditationDisclosure}</p>
              <p>Course completion certificates, where offered, are institutional CCTSRC credentials. They are not government-issued academic degrees. See the Accreditation &amp; Affiliations page for current status.</p>
            </section>
          </div>
        </div>
      )}
    </>
  )
}
