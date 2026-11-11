const days = [
  { d: 'Mon', mode: null },
  { d: 'Tue', mode: null },
  { d: 'Wed', mode: 'Online' },
  { d: 'Thu', mode: 'Online' },
  { d: 'Fri', mode: 'On-campus' },
  { d: 'Sat', mode: 'On-campus' },
  { d: 'Sun', mode: null },
]

export function WeekStrip() {
  return (
    <div>
      <div className="grid grid-cols-7 gap-2 sm:gap-3">
        {days.map((x) => {
          const active = !!x.mode
          const online = x.mode === 'Online'
          return (
            <div key={x.d} className={`rounded-xl border p-2 sm:p-3 text-center ${active ? (online ? 'bg-[#0b2a4a] text-white border-[#0b2a4a]' : 'bg-[#d4a017]/10 text-slate-900 border-[#d4a017]/40') : 'bg-white text-slate-500 border-slate-200'}`}>
              <div className="text-xs sm:text-sm font-medium">{x.d}</div>
              <div className={`mt-2 mx-auto h-2 w-2 rounded-full ${active ? (online ? 'bg-[#d4a017]' : 'bg-[#0b2a4a]') : 'bg-slate-200'}`} />
              <div className="mt-2 text-[11px] sm:text-xs leading-tight min-h-[2.5em] flex items-center justify-center">{x.mode || '—'}</div>
            </div>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#0b2a4a]" /> Wed & Thu: Online — for distance and working students</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#d4a017]" /> Fri & Sat: On-campus — lectures, practicum, spiritual formation</span>
      </div>
    </div>
  )
}
