import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { brand } from '../config/brand'
import { useTitle } from '../lib/titles'
import { verifyCertificate, type VerifyResult } from '../lib/api/certificates'
import '../styles/certificate.css'

export default function CertificatePage() {
  const { code = '' } = useParams()
  useTitle('Certificate')
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])

  useEffect(() => {
    let cancelled = false
    verifyCertificate(code).then(r => { if (!cancelled) setResult(r) }).catch(e => { if (!cancelled) setError(e?.message || 'Could not load the certificate.') })
    QRCode.toDataURL(`${window.location.origin}/verify?code=${encodeURIComponent(code)}`, { width: 180, margin: 1 })
      .then(url => { if (!cancelled) setQr(url) }).catch(() => {})
    return () => { cancelled = true }
  }, [code])

  const base = `${window.location.origin}/verify?code=${encodeURIComponent(code)}`
  const signer = brand.leader?.name && brand.leader?.role
    ? { name: brand.leader.name, title: brand.leader.role }
    : { name: 'Authorised signatory', title: brand.name }

  return (
    <div className="min-h-screen bg-[var(--surface-2)] py-10 px-4">
      <div className="no-print mx-auto mb-5 flex max-w-[1100px] items-center justify-between gap-3">
        <Link to="/portal" className="text-sm text-[var(--accent-text)] hover:underline">← Back to portal</Link>
        <button onClick={() => window.print()} className="h-11 px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] font-medium">Print / Save as PDF</button>
      </div>
      {error && <p className="mx-auto max-w-[1100px] rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">{error}</p>}
      {!result && !error && <p className="mx-auto max-w-[1100px] text-[var(--muted)]">Loading certificate…</p>}
      {result && result.status === 'not_found' && (
        <div className="mx-auto max-w-[1100px] rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <h1 className="text-xl font-semibold">Certificate not found</h1>
          <p className="mt-2 text-[var(--muted)]">This credential code could not be verified.</p>
        </div>
      )}
      {result && result.status !== 'not_found' && (
        <div className="certificate-sheet" data-testid="certificate-sheet">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8a6200]">{brand.shortName} · Short Course Learning</p>
              <h1 className="mt-2 text-4xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Certificate of Completion</h1>
            </div>
            <div className="text-right text-xs text-[#6b7280]">
              {qr && <img src={qr} alt="QR code linking to certificate verification" className="ml-auto h-[110px] w-[110px]" />}
              <p className="mt-1 break-all">{base}</p>
            </div>
          </div>
          <div className="my-8 border-t border-[#d8cba9]" />
          <p className="text-sm uppercase tracking-widest text-[#6b7280]">This certificate is proudly presented to</p>
          <p className="mt-2 text-4xl italic" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>{result.name || 'Learner'}</p>
          <div className="my-6 border-b border-[#d8cba9]" />
          <p className="text-sm text-[#4b5563]">for successfully completing the short course</p>
          <p className="mt-1 text-2xl font-semibold text-[#0b2a4a]">{result.courseTitle}</p>
          <div className="mt-8 grid gap-6 sm:grid-cols-3 text-sm">
            <div><p className="text-xs uppercase tracking-wide text-[#6b7280]">Completed</p><p>{result.completedAt ? new Date(result.completedAt).toLocaleDateString() : '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-[#6b7280]">Issued</p><p>{result.issuedAt ? new Date(result.issuedAt).toLocaleDateString() : '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-[#6b7280]">Score</p><p>{result.score != null ? `${result.score}%` : 'Not displayed'}</p></div>
          </div>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
            <div>
              <div className="h-px w-56 bg-[#9ca3af]" />
              <p className="mt-2 font-medium">{signer.name}</p>
              <p className="text-xs text-[#6b7280]">{signer.title}</p>
            </div>
            <div className="text-right text-xs text-[#6b7280]">
              <p className="font-mono text-sm text-[#0b2a4a]">{code}</p>
              <p>Verify at {base}</p>
            </div>
          </div>
          <p className="mt-8 border-t border-[#d8cba9] pt-4 text-xs text-[#6b7280]">
            Certificate of completion for a short course issued by CCTSRC. It is not an academic degree or diploma.{' '}
            <Link to="/about/accreditation" className="no-print underline">Disclosure and accreditation status</Link>
          </p>
        </div>
      )}
    </div>
  )
}
