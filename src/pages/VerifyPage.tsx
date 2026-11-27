import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BadgeCheck, ShieldX, Search } from 'lucide-react'
import { useTitle } from '../lib/titles'
import { verifyCertificate, type VerifyResult } from '../lib/api/certificates'
import { isValidCredentialCode } from '../lib/certificates/code'

export default function VerifyPage() {
  useTitle('Verify a certificate')
  const [params, setParams] = useSearchParams()
  const [code, setCode] = useState(params.get('code') || '')
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])

  const verify = async (value: string) => {
    setError(''); setLoading(true); setResult(null)
    const normalised = String(value || '').trim().toUpperCase()
    if (!isValidCredentialCode(normalised)) {
      setResult({ status: 'not_found', valid: false, name: '', courseTitle: '', completedAt: null, issuedAt: null, score: null })
      setLoading(false); return
    }
    const next = new URLSearchParams(params); next.set('code', normalised); setParams(next, { replace: true })
    try { setResult(await verifyCertificate(normalised)) } catch (e: any) { setError(e?.message || 'Verification failed. Please try again.') }
    finally { setLoading(false) }
  }

  useEffect(() => { const initial = params.get('code'); if (initial) void verify(initial) }, []) // eslint-disable-line

  const shareable = result && result.status !== 'not_found' ? `${window.location.origin}/verify?code=${encodeURIComponent(code.trim().toUpperCase())}` : ''

  return (
    <div className="mx-auto max-w-2xl px-4 py-12" data-testid="verify-page">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">CCTSRC credentials</p>
      <h1 className="font-display text-3xl font-semibold text-[var(--ink)]">Verify a certificate</h1>
      <p className="mt-2 text-[var(--muted)]">Enter the credential code to confirm a short-course completion certificate.</p>
      <form onSubmit={e => { e.preventDefault(); void verify(code) }} className="mt-6 flex gap-2">
        <label className="sr-only" htmlFor="verify-code">Credential code</label>
        <input id="verify-code" data-testid="verify-code" value={code} onChange={e => setCode(e.target.value)} placeholder="CCT-8F3K-92QD-7XMA" className="h-12 flex-1 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono" />
        <button type="submit" disabled={loading} className="h-12 px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] font-medium inline-flex items-center gap-2"><Search size={17} /> Verify</button>
      </form>
      {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
      {loading && <p className="mt-4 text-[var(--muted)]">Checking…</p>}
      {result && (
        <div className="mt-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6" data-testid="verify-result">
          {result.status === 'valid' && <BadgeCheck className="text-emerald-700" size={28} />}
          {result.status === 'revoked' && <ShieldX className="text-rose-700" size={28} />}
          {result.status === 'not_found' && <ShieldX className="text-[var(--muted)]" size={28} />}
          <h2 className="mt-2 text-xl font-semibold capitalize text-[var(--ink)]">{result.status === 'not_found' ? 'Not found' : result.status}</h2>
          {result.status === 'not_found' ? (
            <p className="mt-1 text-[var(--muted)]">No certificate was found for that code. Check the code and try again.</p>
          ) : (
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Learner</dt><dd className="font-medium text-[var(--ink)]">{result.name}</dd></div>
              <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Course</dt><dd className="font-medium text-[var(--ink)]">{result.courseTitle}</dd></div>
              <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Completed</dt><dd>{result.completedAt ? new Date(result.completedAt).toLocaleDateString() : '—'}</dd></div>
              <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Issued</dt><dd>{result.issuedAt ? new Date(result.issuedAt).toLocaleDateString() : '—'}</dd></div>
              {result.score != null && <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Score</dt><dd>{result.score}%</dd></div>}
            </dl>
          )}
          {shareable && <p className="mt-5 break-all text-xs text-[var(--muted)]">Shareable link: <a className="text-[var(--accent-text)] underline" href={shareable}>{shareable}</a></p>}
          <p className="mt-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
            Certificate of completion for a short course issued by CCTSRC. It is not an academic degree or diploma.{' '}
            <Link to="/about/accreditation" className="text-[var(--accent-text)] underline">Disclosure</Link>
          </p>
        </div>
      )}
    </div>
  )
}
