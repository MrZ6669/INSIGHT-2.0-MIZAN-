import { useDecideAlert } from '../api/queries.js'
import { useI18n } from '../i18n/index.jsx'
import LegalBasis from './LegalBasis.jsx'

const STYLE = {
  critical: ['border-red-300 bg-red-50', '⛔'],
  warning: ['border-amber-300 bg-amber-50', '⚠'],
  info: ['border-sky-200 bg-sky-50', 'ℹ'],
}

export default function AlertCard({ alert }) {
  const t = useI18n().t.alerts
  const decide = useDecideAlert()
  const [cls, icon] = STYLE[alert.severity] ?? STYLE.info
  const isText = (f) => f === 'document_text' || f === 'request_text'
  return (
    <article className={`space-y-2 rounded-xl border p-3 ${cls}`}>
      <header className="flex flex-wrap items-center gap-2">
        <span aria-hidden="true">{icon}</span>
        <span className="font-semibold">{t.codes[alert.code] ?? alert.code}</span>
        <span className="rounded-full bg-white px-2 text-xs font-medium">{t.severity[alert.severity]}</span>
        <span className="ms-auto text-xs text-slate-600">{t.status[alert.status]}{alert.decided_by ? ` · ${alert.decided_by}` : ''}</span>
      </header>
      <ul className="space-y-1 text-sm">
        {alert.evidence.map((e, i) => (
          <li key={i}>
            <span className="text-slate-600">{t.fields[e.field] ?? e.field} : </span>
            {isText(e.field) ? <mark dir="auto" className="bg-red-200 px-1 font-mono text-xs">{e.display}</mark> : <span>{String(e.display)}</span>}
          </li>
        ))}
      </ul>
      <LegalBasis basis={alert.legal_basis} />
      {alert.status === 'open' && (
        <div className="flex gap-2">
          <button disabled={decide.isPending} onClick={() => decide.mutate({ id: alert.id, status: 'acknowledged' })}
            className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium shadow-sm disabled:opacity-40">✓ {t.acknowledge}</button>
          <button disabled={decide.isPending} onClick={() => decide.mutate({ id: alert.id, status: 'dismissed' })}
            className="rounded-lg px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40">{t.dismiss}</button>
        </div>
      )}
    </article>
  )
}
