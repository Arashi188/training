import { useEffect } from 'react'
import { isStagingLabel } from '../../lib/env'

/**
 * Slim "test version" banner shown on every page of non-production deployments.
 * Enabled only by VITE_ENV_LABEL=staging (set on the Vercel PREVIEW deployment).
 * Also guarantees a robots noindex meta tag on those deployments; the matching
 * X-Robots-Tag header is provided by Vercel Edge Middleware / vercel.json for previews.
 */
export function StagingBanner() {
  useEffect(() => {
    if (!isStagingLabel) return
    let el = document.querySelector('meta[data-preview-noindex]') as HTMLMetaElement | null
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute('data-preview-noindex', '1')
      document.head.appendChild(el)
    }
    el.name = 'robots'
    el.content = 'noindex, nofollow'
    return () => { el?.remove() }
  }, [])

  if (!isStagingLabel) return null
  return (
    <div data-testid="staging-banner" role="status" className="bg-[var(--accent)] text-[#0b2a4a] text-center text-xs sm:text-sm font-semibold py-1 px-3">
      Test version. Do not enter real personal information.
    </div>
  )
}
