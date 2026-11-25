import { useEffect, useMemo, useState } from 'react'
import { Bot, CheckCircle2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react'
import { getAiSettings, listAiFeedback, listAiProviders, listAiUsage, saveAiSettings, testAiProviderConnection, updateAiProvider } from '../../lib/api/ai'

type Provider = Awaited<ReturnType<typeof listAiProviders>>[number]

function fmtDate(s?: string | null) { return s ? new Date(s).toLocaleString() : '—' }

export function AdminAiPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [usage, setUsage] = useState<any[]>([])
  const [feedback, setFeedback] = useState<any[]>([])
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [testMsg, setTestMsg] = useState<Record<string, string>>({})

  const load = async () => {
    setLoading(true); setErr('')
    try {
      const [p, u, f, s] = await Promise.all([listAiProviders(), listAiUsage(30), listAiFeedback(100), getAiSettings()])
      setProviders(p as any); setUsage(u as any); setFeedback(f as any); setSettings(s)
    } catch (e: any) { setErr(e?.message || 'Failed to load AI admin data.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const today = new Date().toISOString().slice(0,10)
  const usageToday = useMemo(() => usage.filter(u => String(u.created_at).slice(0,10) === today), [usage, today])
  const failoversToday = usageToday.reduce((a, u) => a + Number(u.failover_count || 0), 0)
  const estCostMonth = useMemo(() => {
    // Rough estimate only - configurable/placeholder rates per 1M tokens.
    let total = 0
    for (const u of usage) {
      const pt = Number(u.prompt_tokens || 0), ct = Number(u.completion_tokens || 0)
      total += (pt / 1_000_000) * 0.10 + (ct / 1_000_000) * 0.40
    }
    return total
  }, [usage])

  const saveProv = async (id: string, patch: any) => {
    setBusy(id)
    try { await updateAiProvider(id, patch); await load() } catch (e: any) { setErr(e?.message || 'Save failed') }
    finally { setBusy(null) }
  }

  const saveSettings = async (patch: any) => {
    setBusy('settings')
    try { await saveAiSettings(patch); await load() } catch (e: any) { setErr(e?.message || 'Settings save failed') }
    finally { setBusy(null) }
  }

  const doTest = async (id: string) => {
    setBusy(`test:${id}`)
    try {
      const r = await testAiProviderConnection(id)
      setTestMsg(m => ({ ...m, [id]: r.ok ? (r.message || 'Connection OK') : (r.message || 'Test failed') }))
    } finally { setBusy(null) }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--ink)] flex items-center gap-2"><Bot size={22} /> AI (Super Admin)</h1>
          <p className="text-sm text-[var(--muted)]">Provider routing, quotas, usage, and feedback. No API keys or conversation text are shown.</p>
        </div>
        <button onClick={() => void load()} className="h-10 px-3 rounded-lg border border-[var(--border)] inline-flex items-center gap-2 text-sm"><RefreshCw size={16} />Refresh</button>
      </div>

      {err && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}
      {loading ? <p className="text-sm text-slate-500">Loading…</p> : (
        <>
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
            <h2 className="font-semibold">Controls</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={!!settings?.ai_enabled} onChange={e=>void saveSettings({ ai_enabled: e.target.checked })} disabled={busy==='settings'} /> AI enabled</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={!!settings?.ai_allow_training_providers} onChange={e=>void saveSettings({ ai_allow_training_providers: e.target.checked })} disabled={busy==='settings'} /> Allow training-data providers</label>
              <label className="block">Daily message cap<input type="number" className="mt-1 w-full h-9 border border-[var(--border)] rounded px-2" value={settings?.ai_daily_message_cap ?? 40} onChange={e=>setSettings((s:any)=>({...s, ai_daily_message_cap: Number(e.target.value)}))} onBlur={()=>void saveSettings({ ai_daily_message_cap: Number(settings?.ai_daily_message_cap ?? 40) })} /></label>
              <label className="block">Daily token cap<input type="number" className="mt-1 w-full h-9 border border-[var(--border)] rounded px-2" value={settings?.ai_daily_token_cap ?? 20000} onChange={e=>setSettings((s:any)=>({...s, ai_daily_token_cap: Number(e.target.value)}))} onBlur={()=>void saveSettings({ ai_daily_token_cap: Number(settings?.ai_daily_token_cap ?? 20000) })} /></label>
            </div>
            <p className="text-xs text-slate-500">Training-providers switch should remain off for launch unless you have explicit approval. API keys are never shown.</p>
          </section>

          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
            <h2 className="font-semibold">Usage (30 days)</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <div className="rounded-lg bg-[var(--surface-2)] p-3"><div className="text-slate-500">Today requests</div><div className="text-xl font-semibold">{usageToday.length}</div></div>
              <div className="rounded-lg bg-[var(--surface-2)] p-3"><div className="text-slate-500">Today failovers</div><div className="text-xl font-semibold">{failoversToday}</div></div>
              <div className="rounded-lg bg-[var(--surface-2)] p-3"><div className="text-slate-500">Month requests</div><div className="text-xl font-semibold">{usage.length}</div></div>
              <div className="rounded-lg bg-[var(--surface-2)] p-3"><div className="text-slate-500">Est. cost (rough)</div><div className="text-xl font-semibold">${estCostMonth.toFixed(4)}</div></div>
            </div>
          </section>

          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3 overflow-auto">
            <h2 className="font-semibold">Providers</h2>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2 pr-2">Provider</th><th className="py-2 pr-2">Status</th><th className="py-2 pr-2">Enabled</th><th className="py-2 pr-2">Approved</th><th className="py-2 pr-2">Priority T/V</th><th className="py-2 pr-2">Limits</th><th className="py-2 pr-2">Last error</th><th className="py-2 pr-2">Test</th></tr></thead>
              <tbody>
                {providers.map(p => {
                  const cooling = p.state?.cooldown_until && new Date(p.state.cooldown_until).getTime() > Date.now()
                  return (
                    <tr key={p.id} className="border-b align-top">
                      <td className="py-2 pr-2"><div className="font-medium">{p.label}</div><div className="text-xs text-slate-500">{p.id} · {p.adapter} · {p.model}</div>{p.trains_on_data && <div className="text-xs text-amber-700">May train on data</div>}</td>
                      <td className="py-2 pr-2">{cooling ? <span className="text-amber-700">Cooling down until {fmtDate(p.state?.cooldown_until)}</span> : p.state?.last_success_at ? <span className="text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 size={14}/>Healthy</span> : <span className="text-slate-500">Unknown</span>}</td>
                      <td className="py-2 pr-2"><input type="checkbox" checked={!!p.enabled} disabled={busy===p.id} onChange={e=>void saveProv(p.id,{ enabled: e.target.checked })} /></td>
                      <td className="py-2 pr-2"><input type="checkbox" checked={!!p.approved_at} disabled={busy===p.id} onChange={e=>void saveProv(p.id,{ approved_at: e.target.checked ? new Date().toISOString() : null })} /><div className="text-[11px] text-slate-500">{p.approved_at ? fmtDate(p.approved_at) : 'Not approved'}</div></td>
                      <td className="py-2 pr-2"><div className="flex gap-1"><input type="number" className="w-16 h-8 border border-[var(--border)] rounded px-1" defaultValue={p.priority_text} onBlur={e=>void saveProv(p.id,{ priority_text: Number(e.target.value) })} /><input type="number" className="w-16 h-8 border border-[var(--border)] rounded px-1" defaultValue={p.priority_voice} onBlur={e=>void saveProv(p.id,{ priority_voice: Number(e.target.value) })} /></div></td>
                      <td className="py-2 pr-2 text-xs text-[var(--muted)]">RPM {p.rpm_limit ?? '—'} / RPD {p.rpd_limit ?? '—'} / TPM {p.tpm_limit ?? '—'}</td>
                      <td className="py-2 pr-2 text-xs text-rose-700 max-w-[220px] break-words">{p.state?.last_error || '—'}</td>
                      <td className="py-2 pr-2"><button className="h-8 px-2 rounded border border-[var(--border)] text-xs" disabled={busy===`test:${p.id}`} onClick={()=>void doTest(p.id)}>Test</button><div className="text-[11px] text-slate-500 mt-1">{testMsg[p.id] || ''}</div></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>

          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
            <h2 className="font-semibold">Thumbs-down feedback (no conversation text)</h2>
            <div className="space-y-2">
              {feedback.filter(f => f.thumbs === 'down').length === 0 ? <p className="text-sm text-slate-500">No thumbs-down feedback.</p> : feedback.filter(f => f.thumbs === 'down').map(f => (
                <div key={f.id} className="border border-[var(--border)] rounded-lg p-3 text-sm">
                  <div className="flex items-center gap-2 text-[var(--muted)]"><XCircle size={14} className="text-rose-600" />{fmtDate(f.created_at)}{f.share_with_college ? <span className="text-amber-700 inline-flex items-center gap-1"><ShieldAlert size={14}/>Shared with college</span> : <span className="text-slate-400">Not shared</span>}</div>
                  <div className="text-xs text-slate-500 mt-1">conversation: {f.conversation_id || '—'} · message: {f.message_id || '—'}</div>
                  {f.note ? <div className="mt-1 text-[var(--muted)]">Note: {f.note}</div> : null}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
