import { useI18n } from '../i18n/index.jsx'

// "Pourquoi ?" panel: what the agent did and why, so the accountant can decide.
export default function WhyPanel({ why }) {
  const { t } = useI18n()
  const a = t.approval
  if (!why) return null
  return (
    <aside className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <h2 className="text-lg font-semibold">{a.why}</h2>
      {why.summary?.length > 0 && (
        <section>
          <h3 className="font-semibold">{a.summary}</h3>
          <ul className="list-disc ps-5" dir="auto">{why.summary.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </section>
      )}
      <section>
        <h3 className="font-semibold">{a.plan}</h3>
        <ol className="list-decimal ps-5">{why.plan?.map((s) => <li key={s} className="font-mono text-xs" dir="ltr">{s}</li>)}</ol>
        {why.draft_source && <p className="mt-1 text-slate-500">{a.draft} : {a.source[why.draft_source] ?? why.draft_source}</p>}
      </section>
      <section>
        <h3 className="font-semibold">{a.docsUsed}</h3>
        {why.documents?.length ? (
          <ul className="ps-1">{why.documents.map((d) => (
            <li key={d.id}>📄 <span dir="ltr">{d.filename}</span> — {d.type ?? '?'} · {t.file.docStatus[d.status] ?? d.status}</li>
          ))}</ul>
        ) : <p className="text-slate-500">{a.none}</p>}
      </section>
      <section>
        <h3 className="font-semibold">{a.rulesFired}</h3>
        {why.rules?.length ? (
          <ul className="ps-1">{why.rules.map((r, i) => (
            <li key={i}>⚠ {r.invoice} : {t.rules[r.rule] ?? r.rule}{r.detail ? ` — ${r.detail}` : ''}</li>
          ))}</ul>
        ) : <p className="text-slate-500">{a.none}</p>}
      </section>
      <section>
        <h3 className="font-semibold">{a.alerts}</h3>
        {why.alerts?.length ? (
          <ul>{why.alerts.map((al, i) => (
            <li key={i}>{al.severity === 'critical' ? '⛔' : al.severity === 'warning' ? '⚠' : 'ℹ'} {t.alerts.codes[al.code] ?? al.code}
              <span className="text-slate-500"> · {t.alerts.severity[al.severity]}</span></li>
          ))}</ul>
        ) : <p className="text-slate-500">{a.none}</p>}
        {why.alerts?.length > 0 && <p className="mt-1 text-xs text-purple-900">{a.alertsNever}</p>}
      </section>
    </aside>
  )
}
