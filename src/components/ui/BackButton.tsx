import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { findPrevious, truncateToIndex, useNavVersion, type NavScope } from '../../lib/navBack'

type Props = {
  /** Which area this control may navigate inside. Defaults to the public site. */
  scope?: NavScope
  label?: string
  className?: string
}

/**
 * Back control for the site chrome.
 *
 * It only renders when the user has actually been to a previous page inside the
 * same scope, and it only ever moves within that scope — so it can never throw
 * an admin out of the panel onto the public homepage, and it never appears on
 * a freshly opened page where there is nowhere to go back to.
 */
export function BackButton({ scope = 'site', label = 'Back', className = '' }: Props) {
  const nav = useNavigate()
  const location = useLocation()
  // Re-render whenever the trail changes so visibility/target stay in sync
  // with the visit recorded for the current route.
  useNavVersion()

  const target = findPrevious(scope, location.pathname)
  if (!target) return null

  const goBack = () => {
    const destination = findPrevious(scope, location.pathname)
    if (!destination) return
    // Drop the current page (and anything after it) so the next Back press
    // moves further back instead of bouncing between the same two pages.
    truncateToIndex(destination.index)
    nav(destination.path)
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={label}
      data-testid="back-button"
      title="Back to previous page"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] ${className}`}
    >
      <ArrowLeft size={18} />
    </button>
  )
}
