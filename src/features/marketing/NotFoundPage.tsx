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
    <div className="min-h-screen flex flex-col bg-slate-50 px-4">
      <StagingBanner />
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-5xl font-semibold text-[#0b2a4a] mb-2">404</h1>
          <p className="text-slate-600 mb-6">The page you’re looking for doesn’t exist or has moved.</p>
          <div className="flex gap-3 justify-center">
            <Link to="/" className="h-11 px-5 inline-flex items-center rounded-lg bg-[#0b2a4a] text-white hover:bg-[#103a66]">Go home</Link>
            <Link to="/courses" className="h-11 px-5 inline-flex items-center rounded-lg border border-slate-300 hover:bg-slate-50">Browse courses</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
