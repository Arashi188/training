import { useMemo } from 'react'

const photoModules = import.meta.glob('/src/assets/photos/*.{webp,jpg,jpeg,png,avif}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export function getPhotoUrl(filename?: string) {
  if (!filename) return ''
  const key = Object.keys(photoModules).find((k) => k.endsWith('/' + filename))
  return key ? photoModules[key] : ''
}

type Motif = 'book' | 'light' | 'arches' | 'circles'

function MotifSvg({ motif }: { motif: Motif }) {
  const common = { stroke: 'rgba(212,160,23,0.55)', strokeWidth: 1.5, fill: 'none' }
  if (motif === 'book') return <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-70" aria-hidden="true"><path {...common} d="M20 30c18-8 30-8 40 0v55c-12-6-26-6-40 0z"/><path {...common} d="M100 30c-18-8-30-8-40 0v55c12-6 26-6 40 0z"/><path {...common} d="M60 30v55"/></svg>
  if (motif === 'light') return <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-70" aria-hidden="true"><path {...common} d="M60 15v20M60 85v20M15 60h20M85 60h20M28 28l14 14M78 78l14 14M92 28L78 42M42 78L28 92"/><circle cx="60" cy="60" r="18" stroke="rgba(212,160,23,0.6)" strokeWidth="1.5" fill="rgba(212,160,23,0.08)"/></svg>
  if (motif === 'arches') return <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-70" aria-hidden="true"><path {...common} d="M20 95V55a20 20 0 0 1 40 0v40"/><path {...common} d="M60 95V55a20 20 0 0 1 40 0v40"/><path {...common} d="M15 95h90"/><path {...common} d="M40 95V60a10 10 0 0 1 20 0v35" stroke="rgba(212,160,23,0.35)"/></svg>
  return <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-70" aria-hidden="true"><circle cx="45" cy="60" r="22" {...common} /><circle cx="75" cy="60" r="22" {...common} /><circle cx="60" cy="45" r="22" {...common} stroke="rgba(212,160,23,0.35)"/></svg>
}

export function PhotoSlot({
  src,
  alt,
  filename,
  className = '',
  aspect = '4/5',
  motif = 'book',
  archTop = false,
  overlay,
  children,
  priority = false,
  width,
  height,
}: {
  src?: string
  alt: string
  filename?: string
  className?: string
  aspect?: string
  motif?: Motif
  archTop?: boolean
  overlay?: React.ReactNode
  children?: React.ReactNode
  priority?: boolean
  width?: number
  height?: number
}) {
  const resolved = useMemo(() => src || getPhotoUrl(filename), [src, filename])
  const radius = archTop ? 'rounded-t-[999px] rounded-b-2xl' : 'rounded-2xl'
  if (resolved) {
    return (
      <div className={`relative overflow-hidden w-full min-w-0 ${radius} ${className}`} style={{ aspectRatio: aspect }}>
        <img src={resolved} alt={alt} loading={priority ? 'eager' : 'lazy'} width={width} height={height} className="absolute inset-0 h-full w-full object-cover" />
        {overlay}
        {children}
      </div>
    )
  }
  return (
    <div className={`relative overflow-hidden w-full min-w-0 ${radius} bg-gradient-to-br from-[#0b2a4a] via-[#123a63] to-[#061a30] text-[#fffdf7] ${className}`} style={{ aspectRatio: aspect }} role="img" aria-label={alt}>
      <svg className="absolute inset-0 h-full w-full opacity-[0.08]" aria-hidden="true"><defs><pattern id="grain" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.6" fill="#fff"/></pattern></defs><rect width="100%" height="100%" fill="url(#grain)"/></svg>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,160,23,0.18),transparent_55%)]" />
      <div className="absolute top-6 left-6 right-6 h-px bg-gradient-to-r from-[#d4a017]/70 via-[#d4a017]/20 to-transparent" />
      <div className="absolute bottom-6 left-6 right-6 h-px bg-gradient-to-l from-[#d4a017]/50 via-[#d4a017]/10 to-transparent" />
      <div className="relative h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center">
        <MotifSvg motif={motif} />
        <span className="text-xs uppercase tracking-[0.2em] text-[var(--accent)]/90 font-medium">CCTSRC</span>
      </div>
      {overlay}
      {children}
    </div>
  )
}
