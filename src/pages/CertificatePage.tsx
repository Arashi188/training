import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { BadgeCheck, ShieldX } from 'lucide-react'
import { brand } from '../config/brand'
import { useTitle } from '../lib/titles'
import { verifyCertificateStatus, type VerifyResult } from '../lib/api/certificates'
import '../styles/certificate.css'

export default function CertificatePage() {
  const { code = '' } = useParams()
  useTitle('Certificate verification')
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
    verifyCertificateStatus(code).then(r => { if (!cancelled) setResult(r) }).catch(e => { if (!cancelled) setError(e?.message || 'Could not verify this credential.') })
    QRCode.toDataURL(`${window.location.origin}/verify?code=${encodeURIComponent(code)}`, { width: 180, margin: 1 })
      .then(url => { if (!cancelled) setQr(url) }).catch(() => {})
    return () => { cancelled = true }
  }, [code])

  const verifyUrl = `${window.location.origin}/verify?code=${encodeURIComponent(code)}`

  return (
    <div className="min-h-screen bg-[var(--surface-2)] py-10 px-4">
      <div className="no-print mx-auto mb-5 flex max-w-[900px] items-center justify-between gap-3">
        <Link to="/verify" className="text-sm text-[var(--accent-text)] hover:underline">← Verify another credential</Link>
        <button onClick={() => window.print()} className="h-11 px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] font-medium">Print / Save as PDF</button>
      </div>
      {error && <p className="mx-auto max-w-[900px] rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">{error}</p>}
      {!result && !error && <p className="mx-auto max-w-[900px] text-[var(--muted)]">Verifying credential…</p>}
      {result && (
        <div className="certificate-sheet mx-auto max-w-[900px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8" data-testid="certificate-sheet">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-text)]">{brand.shortName}</p>
              <h1 className="mt-2 text-3xl font-semibold text-[var(--ink)]" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Credential Verification</h1>
              <p className="mt-3 max-w-xl text-sm text-[var(--muted)]">Verification shows status only. No learner name, course title, score, or personal details are displayed publicly.</p>
            </div>
            <div className="text-right text-xs text-[var(--muted)]">
              {qr && <img src={qr} alt="QR code linking to certificate verification" className="ml-auto h-[110px] w-[110px]" />}
              <p className="mt-1 break-all">{verifyUrl}</p>
            </div>
          </div>
          <div className="mt-8 flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-5">
            {result.valid ? <BadgeCheck className="text-emerald-700" size={28} /> : <ShieldX className="text-rose-700" size={28} />}
            <div>
              <h2 className="text-xl font-semibold text-[var(--ink)]">{result.status === 'not_found' ? 'Credential not found' : result.status === 'revoked' ? 'Credential revoked' : 'Valid credential'}</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">{result.valid ? 'This credential ID belongs to a certificate issued by the platform and has not been revoked.' : 'No active certificate was found for that ID.'}</p>
            </div>
          </div>
          <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Credential ID</dt><dd className="font-mono font-medium text-[var(--ink)]">{code.toUpperCase()}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Status</dt><dd className="font-medium text-[var(--ink)]">{result.valid ? 'Active' : 'Not active'}</dd></div>
          </dl>
          <p className="mt-8 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
            Certificate of completion for a short course issued by {brand.shortName}. It is not an academic degree or diploma.
          </p>
        </div>
      )}
    </div>
  )
}