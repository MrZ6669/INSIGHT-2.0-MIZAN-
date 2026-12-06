import { Link } from 'react-router-dom'
import { useClients, useEinvoiceAdvice, useLegalBasis } from '../api/queries.js'
import LegalBasis from '../components/LegalBasis.jsx'
import { fmt, useI18n } from '../i18n/index.jsx'
import { Building2 } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'

const ITEM_ICON = { ok: '✓', missing: '✗', unknown: '?' }
const STATUS_CLS = { required: 'bg-red-100 text-red-900', not_required: 'bg-green-100 text-green-900', unsure: 'bg-amber-100 text-amber-900' }

export function ReadinessCard({ c, legal, canAdvise = true }) {
  const { t: all, locale } = useI18n()
  const t = all.clients
  const advice = useEinvoiceAdvice()
  const e = c.einvoice
  const fines = fmt(t.fines, { low: e.reported_fine_per_invoice_tnd[0], high: e.reported_fine_per_invoice_tnd[1],
    cap: e.reported_annual_cap_tnd.toLocaleString(locale) })
  return (
    <article className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">{c.display_name}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_CLS[e.status]}`}>{t.status[e.status]}</span>
        <span className="text-xs text-slate-500" dir="auto">{t.rule} {e.rule}{e.note ? ` · ${e.note}` : ''}</span>
      </div>
      {e.status !== 'not_required' && (
        <>
          <p className={e.ready ? 'text-green-800' : 'font-medium text-red-800'}>{e.ready ? `✓ ${t.ready}` : `✗ ${t.notReady}`}</p>
          <ul className="space-y-1 text-sm">
            {e.items.map((i) => <li key={i.key}>{ITEM_ICON[i.state]} {t.items[i.key] ?? i.label} — {t.itemState[i.state]}</li>)}
          </ul>
        </>
      )}
      <p className="text-3xl font-bold text-teal-800">{e.days_until_sanctions} <span className="text-base font-normal text-slate-600">{t.countdown}</span></p>
      <p className="text-sm text-slate-600">{e.paper_sales_invoices} {t.paper}</p>
      <p className="text-xs text-slate-500">{fines}</p>
      {e.legal_basis_keys.map((k) => <LegalBasis key={k} basis={legal?.[k]} />)}
      {canAdvise && e.status !== 'not_required' && !e.ready && (
        <div>
          <button disabled={advice.isPending} onClick={() => advice.mutate(c.id)}
            className="rounded-xl bg-navy shadow-card px-4 py-2 font-semibold text-white disabled:opacity-40">{t.advice}</button>
          {advice.isPending && <span className="ms-2 text-sm text-slate-500">{all.common.writing}</span>}
          {advice.isSuccess && <p className="mt-2 text-sm text-green-800">✓ {t.adviceDone} <Link className="underline" to="/validation">{all.file.toApprove}</Link></p>}
          {advice.isError && <p role="alert" className="text-sm text-red-700">{advice.error.message}</p>}
        </div>
      )}
    </article>
  )
}

export default function Clients() {
  const { t: all } = useI18n()
  const t = all.clients
  const clients = useClients()
  const legal = useLegalBasis()
  if (clients.isLoading) return <p className="text-slate-500">{all.common.loading}</p>
  if (clients.isError) return <p role="alert" className="text-red-700">{t.loadError}</p>
  return (
    <section>
      <PageHeader title={t.title} icon={Building2} />
      <div className="grid gap-4 md:grid-cols-3">{clients.data.map((c) => <ReadinessCard key={c.id} c={c} legal={legal.data} />)}</div>
    </section>
  )
}
