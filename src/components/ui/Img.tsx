import { useState } from 'react'

export function Img({ src, alt, className='', fallbackText, variant='panel' }: { src?: string; alt: string; className?: string; fallbackText?: string; variant?: 'panel'|'avatar'|'wordmark' }) {
  const [err, setErr] = useState(false)
  if (!src || err) {
    if (variant === 'avatar') return <div className={`flex items-center justify-center bg-[var(--ink)] text-[var(--accent)] font-semibold ${className}`} aria-label={alt}>{(fallbackText||alt||'?').split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase()}</div>
    if (variant === 'wordmark') return <div className={`flex items-center justify-center bg-[var(--ink)] text-[#fffdf7] font-semibold tracking-wide ${className}`} aria-label={alt}>{fallbackText || alt}</div>
    return <div className={`relative overflow-hidden bg-gradient-to-br from-[#0b2a4a] to-[#123a63] text-[#fffdf7] ${className}`} role="img" aria-label={alt}>
      <div className="absolute inset-0 opacity-20" style={{backgroundImage:'linear-gradient(135deg, rgba(212,160,23,.5) 25%, transparent 25%, transparent 50%, rgba(212,160,23,.5) 50%, rgba(212,160,23,.5) 75%, transparent 75%, transparent)', backgroundSize:'24px 24px'}} />
      <div className="relative h-full w-full flex items-center justify-center p-4 text-center"><span className="font-display text-lg sm:text-xl">{fallbackText || alt}</span></div>
    </div>
  }
  return <img src={src} alt={alt} className={className} loading="lazy" onError={()=>setErr(true)} />
}
