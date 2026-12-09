import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

type Props = {
  /** Route to use when there is no previous in-app page (fresh tab / direct load). */
  fallback?: string
  label?: string
  className?: string
}

/**
 * Visible "Back" control for the site chrome.
 *
 * - Uses in-app history when the user actually came from another page in this app.
 * - Falls back to a stable route (instead of `history.back()`, which would leave the
 *   site or no-op) when the page was opened directly in a new tab.
 */
export function BackButton({ fallback = '/courses', label = 'Back', className = '' }: Props) {
  const nav = useNavigate()
  const location = useLocation()

  const goBack = () => {
    const hasInAppHistory = window.history.length > 1 && window.history.state?.idx !== undefined
    if (hasInAppHistory) nav(-1)
    else if (location.pathname !== fallback) nav(fallback)
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={label}
      data-testid="back-button"
      title={`Back to previous page`}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] ${className}`}
    >
      <ArrowLeft size={18} />
    </button>
  )
}
