import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, RefreshCw } from 'lucide-react'
import { auth } from '../../lib/auth/AuthService'
import { authErrorMessages } from '../../lib/auth/errors'
import { isGmailAddress } from '../../lib/auth/emailHints'

/** Matches the email provider's own resend throttle so we never invite a rate-limit error. */
const RESEND_COOLDOWN_SECONDS = 60

function formatCooldown(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Incoming-mail illustration: a letter that gently rises out of the envelope
 * inside a soft pulse ring. All motion lives in CSS (themes.css) and is
 * neutralised by the global `prefers-reduced-motion: reduce` rules.
 */
function MailCue({ gmail }: { gmail: boolean }) {
  return (
    <svg
      viewBox="0 0 120 104"
      width="120"
      height="104"
      aria-hidden="true"
      focusable="false"
      className={gmail ? 'text-[#ea4335]' : 'text-[var(--accent)]'}
    >
      <circle cx="60" cy="56" r="46" fill="none" stroke="currentColor" strokeWidth="2" strokeOpacity="0.35" className="cct-ring-pulse" />
      <g className="cct-mail-letter">
        <rect x="34" y="10" width="52" height="36" rx="4" fill="#ffffff" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2.5" />
        <path d="M42 20h36M42 27h36M42 34h22" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <rect x="16" y="40" width="88" height="56" rx="8" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="3" />
      <path
        d="M16 48 L60 76 L104 48 L104 88 A8 8 0 0 1 96 96 L24 96 A8 8 0 0 1 16 88 Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

type Props = {
  /** The address the confirmation link was sent to. */
  email: string
  /** Preserved `?next=` destination for the sign-in link. */
  next: string | null
  /** Returns to the form so a mistyped address can be corrected. */
  onEditEmail: () => void
}

/**
 * The signup "Check your email" confirmation state.
 *
 * Keeps the confirmation-link flow intact while making it easy to act on:
 * the submitted address is shown up front, there is a tailored cue for Gmail
 * addresses (Promotions/Spam) and a neutral inbox cue for everyone else, and
 * resend feedback carries a cooldown so the button can't be spammed.
 */
export function SignupConfirmation({ email, next, onEditEmail }: Props) {
  const gmail = isGmailAddress(email)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [err, setErr] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  const resend = async () => {
    setErr('')
    setResent(false)
    setResending(true)
    const r = await auth.resendSignupConfirmation?.(email)
    setResending(false)
    if (r?.ok) {
      setResent(true)
      setCooldown(RESEND_COOLDOWN_SECONDS)
      return
    }
    const msg = r?.error || authErrorMessages.GENERIC
    setErr(msg)
    // A throttled resend will not clear by retrying immediately — cool down anyway.
    if (msg === authErrorMessages.RATE) setCooldown(RESEND_COOLDOWN_SECONDS)
  }

  const loginHref = `/login${next ? `?next=${encodeURIComponent(next)}` : ''}`

  return (
    <div
      data-testid="signup-confirm-card"
      className="cct-card-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]"
    >
      <div className="flex justify-center">
        <MailCue gmail={gmail} />
      </div>

      <h1 className="mt-3 text-center text-2xl font-semibold">Check your email</h1>
      <p className="mt-1 text-center text-sm text-[var(--muted)]">We sent a confirmation link to</p>
      <p className="mt-2 text-center">
        <span
          data-testid="signup-confirm-email"
          className="inline-flex max-w-full items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)] break-all"
        >
          {email}
        </span>
      </p>
      <p className="mt-3 text-center text-sm text-[var(--muted)]">
        Open it to confirm your address, then sign in. The link is unique to you and expires after a short time.
      </p>

      {/* Provider-specific cue: Gmail gets Promotions/Spam guidance, everyone
          else gets a neutral inbox prompt with the same folder advice. */}
      <div
        data-testid={gmail ? 'signup-gmail-cue' : 'signup-inbox-cue'}
        className={`mt-4 rounded-xl border p-3 text-sm ${
          gmail ? 'border-[#f9d7d3] bg-[#fdf3f2] text-[#8c2f28]' : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]'
        }`}
      >
        <p className="font-semibold text-[var(--ink)]">{gmail ? 'Check Gmail' : 'Check your inbox'}</p>
        <p className="mt-1">
          {gmail ? (
            <>
              Gmail often files new-sender mail under the <strong>Promotions</strong> tab — look there first, then in <strong>Spam</strong>.
            </>
          ) : (
            <>
              If it has not arrived yet, look in your <strong>Spam</strong>, <strong>Junk</strong>, or <strong>Promotions</strong> folder.
            </>
          )}
        </p>
        {gmail && (
          <a
            href="https://mail.google.com/"
            target="_blank"
            rel="noreferrer noopener"
            className="mt-2 inline-flex min-h-11 items-center font-medium text-[#b3261e] underline hover:no-underline"
            data-testid="signup-gmail-link"
          >
            Open Gmail
          </a>
        )}
      </div>

      <div aria-live="polite" className="mt-3">
        {err && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" data-testid="signup-resend-error">
            {err}
          </p>
        )}
        {resent && !err && (
          <p className="cct-soft-in rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" data-testid="signup-resent">
            Confirmation email sent again to {email}.
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <button
          type="button"
          data-testid="signup-resend"
          disabled={resending || cooldown > 0}
          onClick={resend}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={16} className={resending ? 'animate-spin' : ''} aria-hidden="true" />
          {resending
            ? 'Resending...'
            : cooldown > 0
              ? `Resend again in ${formatCooldown(cooldown)}`
              : 'Resend confirmation email'}
        </button>
        <Link
          to={loginHref}
          data-testid="signup-go-signin"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          Go to sign in
        </Link>
      </div>

      <div className="mt-4 text-center">
        <button
          type="button"
          data-testid="signup-edit-email"
          onClick={onEditEmail}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-[var(--accent-text)] hover:underline"
        >
          <Pencil size={14} aria-hidden="true" />
          Edit email / try another address
        </button>
      </div>
    </div>
  )
}
