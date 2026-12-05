import { fr } from '../i18n/fr.js'

const t = fr.approval

// "Pourquoi ?" panel: what the agent did and why, so the accountant can decide.
export default function WhyPanel({ why }) {
  if (!why) return null
  return (
    <aside className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <h2 className="text-lg font-semibold">{t.why}</h2>
      {why.summary?.length > 0 && (
        <section>
          <h3 className="font-semibold">{t.summary}</h3>
          <ul className="list-disc pl-5">{why.summary.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </section>
      )}
      <section>
        <h3 className="font-semibold">{t.plan}</h3>
        <ol className="list-decimal pl-5">{why.plan?.map((s) => <li key={s} className="font-mono text-xs">{s}</li>)}</ol>
        {why.draft_source && <p className="mt-1 text-slate-500">Brouillon : {t.source[why.draft_source] ?? why.draft_source}</p>}
      </section>
      <section>
        <h3 className="font-semibold">{t.docsUsed}</h3>
        {why.documents?.length ? (
          <ul className="pl-1">{why.documents.map((d) => (
            <li key={d.id}>📄 {d.filename} — {d.type ?? '?'} · {fr.file.docStatus[d.status] ?? d.status}</li>
          ))}</ul>
        ) : <p className="text-slate-500">{t.none}</p>}
      </section>
      <section>
        <h3 className="font-semibold">{t.rulesFired}</h3>
        {why.rules?.length ? (
          <ul className="pl-1">{why.rules.map((r, i) => (
            <li key={i}>⚠ {r.invoice} : {fr.rules[r.rule] ?? r.rule}{r.detail ? ` — ${r.detail}` : ''}</li>
          ))}</ul>
        ) : <p className="text-slate-500">{t.none}</p>}
      </section>
      <section>
        <h3 className="font-semibold">{t.alerts}</h3>
        {why.alerts?.length ? (
          <ul>{why.alerts.map((a, i) => (
            <li key={i}>{a.severity === 'critical' ? '⛔' : a.severity === 'warning' ? '⚠' : 'ℹ'} {fr.alerts.codes[a.code] ?? a.code}
              <span className="text-slate-500"> · {fr.alerts.severity[a.severity]}</span></li>
          ))}</ul>
        )
          : <p className="text-slate-500">{t.none}</p>}
        {why.alerts?.length > 0 && <p className="mt-1 text-xs text-purple-900">🔒 Alertes internes : jamais incluses dans le message au client.</p>}
      </section>
    </aside>
  )
}
