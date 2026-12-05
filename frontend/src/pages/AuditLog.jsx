import { useState } from 'react'
import { useAudit, useCloudPayloads, useVerifyChain } from '../api/queries.js'
import { fr } from '../i18n/fr.js'

const t = fr.audit

// Trust view: exactly what left the laptop for the hosted model (masked text only).
function CloudPayloads() {
  const [open, setOpen] = useState(false)
  const payloads = useCloudPayloads()
  return (
    <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
      <button onClick={() => setOpen(!open)} className="font-semibold text-teal-800">
        {open ? '▾' : '▸'} Ce qui est parti dans le cloud ({payloads.data?.length ?? 0} derniers envois)
      </button>
      {open && payloads.data?.map((p) => (
        <div key={p.id} className="mt-3 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">{new Date(p.ts).toLocaleString('fr-FR', { timeZone: 'Africa/Tunis' })} · {p.task} · sha256 {p.sha256.slice(0, 12)}…</p>
          <pre dir="auto" className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-2 text-xs">{p.payload}</pre>
        </div>
      ))}
    </section>
  )
}

const FILTERS = [
  ['actor', 'Acteur', ['agent', 'accountant', 'copilot', 'system', 'gateway']],
  ['result', 'Résultat', ['ok', 'error', 'blocked', 'flagged']],
  ['data_class', 'Données', ['SENSITIVE', 'MASKED', 'PUBLIC']],
  ['action', 'Action', ['llm.', 'outbox.', 'state.', 'alert.', 'copilot.', 'injection.', 'export.']],
]

function FilterBar({ value, onChange }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      {FILTERS.map(([key, label, options]) => (
        <label key={key} className="text-sm">
          <span className="block text-slate-600">{label}</span>
          <select value={value[key] ?? ''} onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            className="rounded-lg border border-slate-300 px-2 py-1">
            <option value="">Tous</option>
            {options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </label>
      ))}
      {Object.values(value).some(Boolean) && (
        <button onClick={() => onChange({})} className="rounded-lg px-2 py-1 text-sm text-teal-700 underline">Effacer les filtres</button>
      )}
    </div>
  )
}

export default function AuditLog() {
  const [filters, setFilters] = useState({})
  const entries = useAudit(filters)
  const verify = useVerifyChain()
  return (
    <section>
      <div className="mb-4 flex items-center gap-4">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <button onClick={() => verify.mutate()} disabled={verify.isPending}
          className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-50">
          {t.verify}
        </button>
        {verify.data && (
          <span role="status" className={verify.data.status === 'intact' ? 'text-green-800' : 'font-bold text-red-700'}>
            {verify.data.status === 'intact' ? `✓ ${t.intact}` : `✗ ${t.broken}`} — {verify.data.message}
          </span>
        )}
      </div>
      <CloudPayloads />
      <FilterBar value={filters} onChange={setFilters} />
      {entries.isLoading && <p className="text-slate-500">{t.loading}</p>}
      {entries.isError && <p role="alert" className="text-red-700">{t.error}</p>}
      {entries.data?.length === 0 && <p className="text-slate-500">{t.empty}</p>}
      {entries.data?.length > 0 && (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>{['#', 'Heure', 'Acteur', 'Action', 'Étape', 'Résultat', 'Routage', 'Détail'].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {entries.data.map((e) => (
                <tr key={e.seq} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2 text-slate-500">{e.seq}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(e.ts).toLocaleString('fr-FR', { timeZone: 'Africa/Tunis' })}</td>
                  <td className="px-3 py-2">{e.actor}</td>
                  <td className="px-3 py-2 font-mono">{e.action}</td>
                  <td className="px-3 py-2">{e.step}</td>
                  <td className="px-3 py-2">{e.result}</td>
                  <td className="px-3 py-2">{e.data_class ? `${e.data_class} → ${e.target}` : ''}</td>
                  <td className="px-3 py-2 text-slate-600">{[e.input_summary, e.reason].filter(Boolean).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
