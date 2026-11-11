import { Link } from 'react-router-dom'
import { useTitle } from '../../lib/titles'
export function NotFoundPage() {
  useTitle('Page not found')
  return <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4"><div className="text-center max-w-md"><h1 className="text-5xl font-semibold text-slate-900 mb-2">404</h1><p className="text-slate-600 mb-6">The page you’re looking for doesn’t exist or has moved.</p><div className="flex gap-3 justify-center"><Link to="/" className="h-11 px-5 inline-flex items-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Go home</Link><Link to="/courses" className="h-11 px-5 inline-flex items-center rounded-lg border border-slate-300 hover:bg-slate-50">Browse courses</Link></div></div></div>
}
