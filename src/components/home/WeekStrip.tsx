// How study is delivered, per the CCTSRC Prospectus 2025-2030 §2.4.
// Exact class dates are published annually on Eskooly — this component
// shows the modes of study, not fixed weekdays.
const modes = [
  { d: 'Live class', mode: 'Zoom', tone: 'navy' },
  { d: 'Campus', mode: 'On-site', tone: 'gold' },
  { d: 'Intensive', mode: 'Hybrid', tone: 'navy' },
  { d: 'Eskooly', mode: 'LMS', tone: 'gold' },
  { d: 'Library', mode: 'On-site', tone: 'gold' },
  { d: 'Self-study', mode: 'Reading', tone: 'plain' },
  { d: 'Practicum', mode: 'Field', tone: 'plain' },
]

export function WeekStrip() {
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-3">
        {modes.map((x) => {
          const navy = x.tone === 'navy'
          const gold = x.tone === 'gold'
          return (
            <div key={x.d} className={`rounded-xl border p-2 sm:p-3 text-center ${navy ? 'bg-[#0b2a4a] text-white border-[#0b2a4a]' : gold ? 'bg-[#d4a017]/10 text-slate-900 border-[#d4a017]/40' : 'bg-white text-slate-500 border-slate-200'}`}>
              <div className="text-xs sm:text-sm font-medium">{x.d}</div>
              <div className={`mt-2 mx-auto h-2 w-2 rounded-full ${navy ? 'bg-[#d4a017]' : gold ? 'bg-[#0b2a4a]' : 'bg-slate-200'}`} />
              <div className="mt-2 text-[11px] sm:text-xs leading-tight min-h-[2.5em] flex items-center justify-center">{x.mode}</div>
            </div>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#0b2a4a]" /> Distance students attend live classes on Zoom (video on)</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#d4a017]" /> Campus/Online intensives run in January, June &amp; August (3–5 days)</span>
      </div>
      <p className="mt-2 text-xs text-slate-500">Exact class dates and timetables are published annually on Eskooly and in the Academic Catalog.</p>
    </div>
  )
}
