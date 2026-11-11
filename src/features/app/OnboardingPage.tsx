import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLmsStore } from '../../store/useLmsStore'
import { useTitle } from '../../lib/titles'

const cats=['Programming','Business','Design','Productivity']
export function OnboardingPage(){
  useTitle('Onboarding')
  const nav=useNavigate(); const setPrefs=useLmsStore(s=>s.setPreferences)
  const [step,setStep]=useState(1); const [interests,setInterests]=useState<string[]>([]); const [goal,setGoal]=useState(10)
  const toggle=(c:string)=>setInterests(i=> i.includes(c)? i.filter(x=>x!==c):[...i,c])
  const finish=(skip=false)=>{ setPrefs({ interests: skip?[]:interests, dailyGoal: skip?10:goal, onboardingDone:true }); nav('/dashboard') }
  return <div className="max-w-2xl mx-auto"><p className="text-sm text-slate-600 mb-2">Step {step} of 2</p><div className="h-2 bg-slate-200 rounded-full mb-6"><div className="h-full bg-indigo-600 rounded-full" style={{width:`${step*50}%`}}/></div>
    {step===1 ? <div className="bg-white border border-slate-200 rounded-xl p-6"><h1 className="text-2xl font-semibold mb-2">What do you want to learn?</h1><p className="text-slate-600 mb-4">Pick a few interests to personalize recommendations.</p><div className="grid grid-cols-2 gap-3 mb-6">{cats.map(c=> <button key={c} onClick={()=>toggle(c)} className={`h-12 rounded-lg border ${interests.includes(c)?'border-indigo-600 bg-indigo-50 text-indigo-700':'border-slate-300 hover:bg-slate-50'}`}>{c}</button>)}</div><div className="flex justify-between"><button onClick={()=>finish(true)} className="text-slate-600 hover:text-slate-900">Skip</button><button onClick={()=>setStep(2)} className="h-11 px-5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Continue</button></div></div>
    : <div className="bg-white border border-slate-200 rounded-xl p-6"><h1 className="text-2xl font-semibold mb-2">Set a daily reading goal</h1><p className="text-slate-600 mb-4">A small goal helps you stay consistent.</p><div className="flex gap-3 mb-6">{[5,10,20].map(m=> <button key={m} onClick={()=>setGoal(m)} className={`flex-1 h-16 rounded-xl border text-lg font-medium ${goal===m?'border-indigo-600 bg-indigo-50 text-indigo-700':'border-slate-300 hover:bg-slate-50'}`}>{m} min</button>)}</div><div className="flex justify-between"><button onClick={()=>setStep(1)} className="text-slate-600">Back</button><div className="flex gap-2"><button onClick={()=>finish(true)} className="text-slate-600 px-3">Skip</button><button onClick={()=>finish(false)} className="h-11 px-5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Finish</button></div></div></div>}
  </div>
}
