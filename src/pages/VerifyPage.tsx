import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BadgeCheck, Search, ShieldX } from 'lucide-react'
import { useTitle } from '../lib/titles'
import { verifyCertificate, type VerifyResult } from '../lib/api/certificates'
import { isVerificationCodeShape } from '../lib/certificates/code'

export default function VerifyPage() {
  useTitle('Verify a certificate')
  const [params, setParams] = useSearchParams()
  const [code, setCode] = useState(params.get('code') || '')
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])

  const verify = async (value: string) => {
    setError(''); setLoading(true); setResult(null)
    const normalised = String(value || '').trim().toUpperCase()
    if (!isVerificationCodeShape(normalised)) {
      setResult({ status: 'not_found', valid: false, name: '', courseTitle: '', completedAt: null, issuedAt: null, score: null })
      setLoading(false)
      return
    }
    const next = new URLSearchParams(params)
    next.set('code', normalised)
    setParams(next, { replace: true })
    try {
      const verified = await verifyCertificate(normalised)
      // Privacy guard: public verification never retains or renders learner details.
      setResult({ status: verified.status, valid: verified.valid, name: '', courseTitle: '', completedAt: null, issuedAt: null, score: null })
    } catch (e: any) {
      setError(e?.message || 'Verification failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { const initial = params.get('code'); if (initial) void verify(initial) }, []) // eslint-disable-line

  const shareable = result?.valid ? `${window.location.origin}/verify?code=${encodeURIComponent(code.trim().toUpperCase())}` : ''

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Credentials</p>
      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--ink)] sm:text-4xl">Verify a certificate</h1>
      <p className="mt-3 max-w-2xl text-[var(--muted)]">
        Enter the credential ID to confirm that a certificate was issued and has not been revoked. Verification shows status only — no learner name, score, or personal details.
      </p>
      <form onSubmit={e => { e.preventDefault(); void verify(code) }} className="mt-7 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="verify-code">Credential ID</label>
        <input id="verify-code" data-testid="verify-code" value={code} onChange={e => setCode(e.target.value)} placeholder="CCT-XXXX-XXXX-XXXX" className="h-12 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono uppercase" />
        <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-6 font-semibold text-[var(--accent-contrast)] disabled:opacity-60">
          <Search size={17} /> {loading ? 'Checking…' : 'Verify'}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
      {result && (
        <div className="mt-7 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6" data-testid="verify-result">
          <div className="flex items-start gap-3">
            {result.valid ? <BadgeCheck className="text-emerald-700" size={28} /> : <ShieldX className="text-rose-700" size={28} />}
            <div>
              <h2 className="text-xl font-semibold capitalize text-[var(--ink)]">
                {result.status === 'not_found' ? 'Credential not found' : result.status === 'revoked' ? 'Credential revoked' : 'Valid credential'}
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {result.valid
                  ? 'This credential ID belongs to a certificate issued by the platform and has not been revoked.'
                  : 'No active certificate was found for that ID. Check the code and try again.'}
              </p>
            </div>
          </div>
          <dl className="mt-5 grid gap-3 border-t border-[var(--border)] pt-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Credential ID</dt><dd className="font-mono font-medium text-[var(--ink)]">{code.trim().toUpperCase()}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-[var(--muted)]">Status</dt><dd className="font-medium text-[var(--ink)]">{result.valid ? 'Active' : 'Not active'}</dd></div>
          </dl>
          {shareable && <p className="mt-5 break-all text-xs text-[var(--muted)]">Shareable verification link: <a className="text-[var(--accent-text)] underline" href={shareable}>{shareable}</a></p>}
          <p className="mt-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
            Certificates are course-completion credentials, not academic degrees.{' '}
            <Link to="/terms" className="text-[var(--accent-text)] underline">Terms</Link>
          </p>
        </div>
      )}
    </div>
  )
}
