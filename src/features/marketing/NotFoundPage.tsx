import { Link } from 'react-router-dom'
import { useEffect } from 'react'
import { useTitle } from '../../lib/titles'
import { StagingBanner } from '../../components/ui/StagingBanner'

export function NotFoundPage() {
  useTitle('Page not found', 'The page you requested could not be found.')
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])
  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-2)] px-4">
      <StagingBanner />
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-5xl font-semibold text-[#0b2a4a] mb-2">404</h1>
          <p className="text-[var(--muted)] mb-6">The page you’re looking for doesn’t exist or has moved.</p>
          <div className="flex gap-3 justify-center">
            <Link to="/" className="h-11 px-5 inline-flex items-center rounded-lg bg-[var(--ink)] text-white hover:bg-[var(--ink-2)]">Go home</Link>
            <Link to="/courses" className="h-11 px-5 inline-flex items-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)]">Browse courses</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
