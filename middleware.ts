/**
 * Vercel Edge Middleware: mark every non-production deployment noindex.
 *
 * Vercel injects VERCEL_ENV ('production' | 'preview' | 'development') into edge
 * runtimes. This middleware only adds the header when it is not 'production',
 * so the production site stays indexable. The React StagingBanner adds a
 * matching robots meta tag whenever VITE_ENV_LABEL=staging.
 */
export const config = { matcher: '/(.*)' }

export default function middleware() {
  const isProduction = process.env.VERCEL_ENV === 'production'
  const response = new Response(null, { headers: { 'x-middleware-next': '1' } })
  if (!isProduction) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
}
