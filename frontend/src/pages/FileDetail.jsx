import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { downloadUrl, useAddDocuments, useAudit, useFile, useProposeExport } from '../api/queries.js'
import AlertCard from '../components/AlertCard.jsx'
import DocPreview from '../components/DocPreview.jsx'
import { NoteCard } from './InternalNotes.jsx'
import Draft, { isRtl } from '../components/Draft.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useI18n } from '../i18n/index.jsx'

// Amounts are integer millimes: shown with 3 decimals in TND, digits in the UI language's format.
const tnd = (m, locale) => (m == null ? '—' : `${(m / 1000).toLocaleString(locale, { minimumFractionDigits: 3 })} TND`)
const DOC_ICON = { present: '✓', missing: '✗', invalid: '⚠', unreadable: '⚠', pending: '…' }

export function Invoice({ inv }) {
  const { t: all, locale } = useI18n()
  const t = all.file
  const f = t.fields
  const rows = [[f.supplier, inv.supplier_display], [f.buyer, inv.buyer_display], [f.number, inv.number],
    [f.date, inv.date], [f.taxId, inv.supplier_tax_id_display ?? '—'], [f.iban, inv.iban_display ?? '—'],
    [f.ht, tnd(inv.ht_m, locale)], [f.vat, tnd(inv.vat_m, locale)], [f.timbre, tnd(inv.timbre_m, locale)],
    [f.ttc, tnd(inv.ttc_m, locale)]]
  return (
    <div className="space-y-3">
      <p className="font-semibold">{t.invoice} · {t.directions[inv.direction] ?? inv.direction}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd dir="auto">{v}</dd></div>)}
      </dl>
      <ul className="space-y-1 text-sm">
        {inv.checks.map((c) => (
          <li key={c.rule} className={c.ok ? 'text-green-800' : 'font-medium text-amber-800'}>
            {c.ok ? '✓' : '⚠'} {all.rules[c.rule] ?? c.rule}{c.detail ? ` — ${c.detail}` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ExportButton({ fileId }) {
  const t = useI18n().t.file
  const exp = useProposeExport(fileId)
  return (
    <div className="flex items-center gap-3">
      <button onClick={() => exp.mutate('xlsx')} disabled={exp.isPending}
        className="rounded-lg border border-teal-700 px-3 py-1.5 text-sm font-semibold text-teal-700 disabled:opacity-40">
        {t.export}
      </button>
      {exp.isSuccess && <Link to={`/validation/${exp.data.outbox_id}`} className="text-sm font-semibold text-teal-700 underline">{t.toApprove}</Link>}
      {exp.isError && <span role="alert" className="text-sm text-red-700">{exp.error.message}</span>}
    </div>
  )
}

function Upload({ fileId }) {
  const { t: all } = useI18n()
  const t = all.file
  const [files, setFiles] = useState([])
  const add = useAddDocuments(fileId)
  return (
    <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4">
      <p className="font-semibold">{t.upload}</p>
      <input type="file" multiple accept=".pdf,.xml,.jpg,.jpeg,.png" onChange={(e) => setFiles([...e.target.files])} />
      <button disabled={!files.length || add.isPending} onClick={() => add.mutate(files)}
        className="ms-2 rounded-xl bg-navy shadow-card px-4 py-2 font-semibold text-white disabled:opacity-40">{all.common.send}</button>
      {add.isSuccess && <p className="text-green-800">✓ {t.uploadDone}</p>}
      {add.isError && <p role="alert" className="text-red-700">{add.error.message}</p>}
    </div>
  )
}

export default function FileDetail() {
  const { t: all, locale } = useI18n()
  const t = all.file
  const { fileId } = useParams()
  const file = useFile(fileId)
  const audit = useAudit(fileId)
  if (file.isLoading) return <p className="text-slate-500">{all.common.loading}</p>
  if (file.isError) return <p role="alert" className="text-red-700">{t.notFound}</p>
  const f = file.data
  const invoiceOf = (docId) => f.invoices.find((i) => i.doc_id === docId)
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{f.client_name ?? all.common.unknownClient}</h1>
        <StatusBadge state={f.state} />
        {f.state_reason && <span className="text-sm text-slate-500" dir="auto">{f.state_reason}</span>}
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">{t.request}</h2>
          <p className="text-sm text-slate-600">
            {f.type ? all.types[f.type] : '…'} · {all.languages[f.language] ?? '…'} · {all.urgency[f.urgency] ?? ''}
          </p>
          <p dir={isRtl(f.body) ? 'rtl' : 'ltr'} className="mt-2 whitespace-pre-wrap">{f.body}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">{t.checklist}</h2>
          {f.required_docs.length === 0 && <p className="text-sm text-slate-500">{t.noDocs}</p>}
          <ul className="space-y-1">
            {f.required_docs.map((d) => (
              <li key={d.doc_type} className={d.status === 'present' ? 'text-green-800' : 'font-medium text-amber-800'}>
                {DOC_ICON[d.status]} <span dir="auto">{d.label}</span> — {t.docStatus[d.status]}
              </li>
            ))}
          </ul>
          {f.state === 'WAITING_DOCS' && <div className="mt-3"><Upload fileId={f.id} /></div>}
        </div>
      </section>

      {(f.alerts.length > 0 || f.internal_notes.length > 0) && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{all.alerts.title} ({f.alerts.length})</h2>
          {f.internal_notes.map((n) => <NoteCard key={n.id} note={n} />)}
          <div className="grid gap-3 md:grid-cols-2">{f.alerts.map((a) => <AlertCard key={a.id} alert={a} />)}</div>
        </section>
      )}

      {f.outbox.length > 0 && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">{t.messages}</h2>
          {f.outbox.map((o) => (
            <div key={o.id} className="mb-3 border-b border-slate-100 pb-3">
              <p className="text-sm text-slate-500">
                {all.approval.kinds[o.kind] ?? o.kind} · {o.status}
                {o.status === 'pending_approval' && <Link to={`/validation/${o.id}`} className="ms-2 font-semibold text-teal-700 underline">{t.validate}</Link>}
              </p>
              <Draft subject={o.payload.subject} body={o.payload.body} />
              {o.kind === 'export' && o.status === 'sent' && (
                <a href={downloadUrl(o.id)} className="text-sm font-semibold text-teal-700 underline">{t.download}</a>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t.documents}</h2>
          {f.invoices?.length > 0 && <ExportButton fileId={f.id} />}
        </div>
        {f.documents.length === 0 && <p className="text-slate-500">{t.noDocs}</p>}
        {f.documents.map((d) => {
          const inv = invoiceOf(d.id)
          return (
            <article key={d.id} className="grid gap-4 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
              <div>
                <p className="mb-2 font-medium">
                  {DOC_ICON[d.status]} {d.filename} · {t.docStatus[d.status] ?? d.status}
                  {d.ocr_confidence != null && ` · ${t.fields.confidence} ${Math.round(d.ocr_confidence * 100)} %`}
                </p>
                {d.status_reason && <p className="mb-2 text-sm text-amber-800">{d.status_reason}</p>}
                <DocPreview doc={d} />
              </div>
              <div>{inv ? <Invoice inv={inv} /> : <p className="text-slate-500">{t.noInvoice}</p>}</div>
            </article>
          )
        })}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 font-semibold">{t.history}</h2>
        <ol className="space-y-1 text-sm">
          {audit.data?.slice().reverse().map((e) => (
            <li key={e.seq}>
              <span className="text-slate-500">{new Date(e.ts).toLocaleTimeString(locale, { timeZone: 'Africa/Tunis' })}</span>{' '}
              <span className="font-mono">{e.action}</span> · {e.result}
              {e.data_class && <span className="text-slate-500"> · {e.data_class} → {e.target}</span>}
              {e.input_summary && <span className="text-slate-600"> · {e.input_summary}</span>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
