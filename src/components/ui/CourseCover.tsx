const palettes = [
  { from: '#0b2a4a', to: '#123a63', accent: '#d4a017' },
  { from: '#123a63', to: '#1b4b73', accent: '#f3d27a' },
  { from: '#0b2a4a', to: '#0f766e', accent: '#d4a017' },
  { from: '#1e293b', to: '#0b2a4a', accent: '#d4a017' },
  { from: '#134e4a', to: '#0b2a4a', accent: '#f3d27a' },
  { from: '#0b2a4a', to: '#334155', accent: '#d4a017' },
]
function hash(s: string) { let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return Math.abs(h) }
export function CourseCover({ course, className='' }: { course: { id: string; category: string; title?: string }, className?: string }) {
  const h = hash(course.id || course.category)
  const p = palettes[h % palettes.length]
  const icon = (course.category || 'Course').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase() || 'C'
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}>
      <svg className="absolute inset-0 w-full h-full opacity-[0.12]" aria-hidden="true">
        <defs><pattern id={`pc-${h}`} x="0" y="0" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 16h32M16 0v32" stroke="white" strokeWidth="0.75"/><circle cx="16" cy="16" r="2" fill="white"/></pattern></defs>
        <rect width="100%" height="100%" fill={`url(#pc-${h})`} />
      </svg>
      <div className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full" style={{background:`${p.accent}22`}} />
      <div className="relative h-full w-full flex items-end justify-between p-4">
        <div className="h-10 w-10 rounded-lg flex items-center justify-center text-sm font-bold" style={{background:`${p.accent}33`, color:'#fffdf7', border:`1px solid ${p.accent}66`}}>{icon}</div>
        <div className="h-1.5 w-12 rounded-full" style={{background:p.accent}} />
      </div>
    </div>
  )
}
