import { Link } from 'react-router-dom'
import { useClients, useEinvoiceAdvice, useLegalBasis } from '../api/queries.js'
import LegalBasis from '../components/LegalBasis.jsx'
import { fr } from '../i18n/fr.js'

const t = fr.clients
const ITEM_ICON = { ok: '✓', missing: '✗', unknown: '?' }
const STATUS_CLS = { required: 'bg-red-100 text-red-900', not_required: 'bg-green-100 text-green-900', unsure: 'bg-amber-100 text-amber-900' }

function Card({ c, legal }) {
  const advice = useEinvoiceAdvice()
  const e = c.einvoice
  const fines = t.fines.replace('{low}', e.reported_fine_per_invoice_tnd[0]).replace('{high}', e.reported_fine_per_invoice_tnd[1])
    .replace('{cap}', e.reported_annual_cap_tnd.toLocaleString('fr-FR'))
  return (
    <article className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">{c.display_name}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_CLS[e.status]}`}>{t.status[e.status]}</span>
        <span className="text-xs text-slate-500">{t.rule} {e.rule}{e.note ? ` · ${e.note}` : ''}</span>
      </div>
      {e.status !== 'not_required' && (
        <>
          <p className={e.ready ? 'text-green-800' : 'font-medium text-red-800'}>{e.ready ? `✓ ${t.ready}` : `✗ ${t.notReady}`}</p>
          <ul className="space-y-1 text-sm">
            {e.items.map((i) => <li key={i.key}>{ITEM_ICON[i.state]} {i.label} — {t.itemState[i.state]}</li>)}
          </ul>
        </>
      )}
      <p className="text-3xl font-bold text-teal-800">{e.days_until_sanctions} <span className="text-base font-normal text-slate-600">{t.countdown}</span></p>
      <p className="text-sm text-slate-600">{e.paper_sales_invoices} {t.paper}</p>
      <p className="text-xs text-slate-500">{fines}</p>
      {e.legal_basis_keys.map((k) => <LegalBasis key={k} basis={legal?.[k]} />)}
      {e.status !== 'not_required' && !e.ready && (
        <div>
          <button disabled={advice.isPending} onClick={() => advice.mutate(c.id)}
            className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-40">{t.advice}</button>
          {advice.isPending && <span className="ml-2 text-sm text-slate-500">Rédaction…</span>}
          {advice.isSuccess && <p className="mt-2 text-sm text-green-800">✓ {t.adviceDone} <Link className="underline" to="/validation">À valider →</Link></p>}
          {advice.isError && <p role="alert" className="text-sm text-red-700">{advice.error.message}</p>}
        </div>
      )}
    </article>
  )
}

export default function Clients() {
  const clients = useClients()
  const legal = useLegalBasis()
  if (clients.isLoading) return <p className="text-slate-500">Chargement…</p>
  if (clients.isError) return <p role="alert" className="text-red-700">Impossible de charger les clients.</p>
  return (
    <section>
      <h1 className="mb-4 text-2xl font-bold">{t.title}</h1>
      <div className="grid gap-4 md:grid-cols-3">{clients.data.map((c) => <Card key={c.id} c={c} legal={legal.data} />)}</div>
    </section>
  )
}
