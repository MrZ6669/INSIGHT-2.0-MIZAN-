import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApprove, useFile, useOutbox, useOutboxItem, useReject, useSendDirect } from '../api/queries.js'
import DocPreview from '../components/DocPreview.jsx'
import { Invoice } from './FileDetail.jsx'
import Draft from '../components/Draft.jsx'
import WhyPanel from '../components/WhyPanel.jsx'
import { useI18n } from '../i18n/index.jsx'
import { CheckSquare, Mail } from 'lucide-react'
import { Badge, PageHeader } from '../components/ui.jsx'

export function ApprovalList() {
  const { t: all } = useI18n()
  const t = all.approval
  const items = useOutbox()
  if (items.isLoading) return <p className="text-slate-500">{all.common.loading}</p>
  if (items.isError) return <p role="alert" className="text-red-700">{t.loadError}</p>
  return (
    <section>
      <PageHeader title={t.title} icon={CheckSquare} />
      {items.data.length === 0 && <p className="text-slate-500">{t.empty}</p>}
      <ul className="space-y-3">
        {items.data.map((i) => (
          <li key={i.id}>
            <Link to={`/validation/${i.id}`} className="flex items-center gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-card transition hover:border-brand/50 hover:shadow-elevated">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-700"><Mail className="h-5 w-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{i.client_name ?? all.common.unknownClient} <span className="ms-2 align-middle"><Badge variant="violet">{t.kinds[i.kind] ?? i.kind}</Badge></span></p>
              <p className="truncate text-sm text-slate-600" dir="auto">{i.payload.subject}</p>
              </span>
              <span className="text-sm font-semibold text-brand-dark">{t.title && all.file.validate}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Trust demo: asks the server to send WITHOUT approval. The server refuses and logs it.
function SendWithoutApproval({ id }) {
  const t = useI18n().t.approval
  const send = useSendDirect()
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-3 text-sm">
      <button onClick={() => send.mutate({ id })} disabled={send.isPending}
        className="font-semibold text-slate-600 underline disabled:opacity-40">
        {t.sendTest}
      </button>
      {send.isError && <p role="alert" className="mt-1 font-semibold text-red-700">⛔ {send.error.message} {t.sendRefused}</p>}
      {send.isSuccess && <p className="mt-1 font-semibold text-red-700">{t.sendAccepted}</p>}
    </div>
  )
}

// The original documents next to what the agent read from them, so the accountant can check before deciding.
function SourceDocuments({ fileId }) {
  const { t } = useI18n()
  const file = useFile(fileId)
  const docs = file.data?.documents ?? []
  if (!docs.length) return null
  const invoiceOf = (docId) => file.data.invoices.find((i) => i.doc_id === docId)
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{t.file.documents}</h2>
      {docs.map((d) => {
        const inv = invoiceOf(d.id)
        return (
          <article key={d.id} className="grid gap-4 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium" dir="ltr">{d.filename} · {t.file.docStatus[d.status] ?? d.status}</p>
              <DocPreview doc={d} />
            </div>
            <div>{inv ? <Invoice inv={inv} /> : <p className="text-slate-500">{t.file.noInvoice}</p>}</div>
          </article>
        )
      })}
    </section>
  )
}

export function ApprovalView({ item }) {
  const t = useI18n().t.approval
  const [draft, setDraft] = useState({ subject: item.payload.subject, body: item.payload.body })
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const approve = useApprove()
  const reject = useReject()
  const navigate = useNavigate()
  const busy = approve.isPending || reject.isPending
  const edited = draft.subject !== item.payload.subject || draft.body !== item.payload.body
  const pending = item.status === 'pending_approval'
  const done = () => navigate(`/dossiers/${item.file_id}`)

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="space-y-4 lg:col-span-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.kinds[item.kind] ?? item.kind}</h1>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <Draft subject={draft.subject} body={draft.body} editable={pending} onChange={setDraft} />
        </div>
        {(approve.isError || reject.isError) && (
          <p role="alert" className="text-red-700">{(approve.error || reject.error).message}</p>
        )}
        {pending && !rejecting && (
          <div className="flex flex-wrap gap-3">
            <button disabled={busy || edited} onClick={() => approve.mutate({ id: item.id }, { onSuccess: done })}
              className="rounded-xl bg-navy shadow-card px-5 py-3 font-semibold text-white disabled:opacity-40">
              ✓ {t.approve}
            </button>
            <button disabled={busy || !edited} onClick={() => approve.mutate({ id: item.id, ...draft }, { onSuccess: done })}
              className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-40">
              ✎ {t.editApprove}
            </button>
            <button disabled={busy} onClick={() => setRejecting(true)}
              className="rounded-lg border border-red-700 px-5 py-3 font-semibold text-red-700 disabled:opacity-40">
              ✗ {t.reject}
            </button>
          </div>
        )}
        {pending && rejecting && (
          <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-4">
            <label className="block">
              <span className="text-sm">{t.rejectReason}</span>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="flex gap-3">
              <button disabled={busy || reason.trim().length < 3}
                onClick={() => reject.mutate({ id: item.id, reason: reason.trim() }, { onSuccess: done })}
                className="rounded-lg bg-red-700 px-5 py-3 font-semibold text-white disabled:opacity-40">
                {t.confirmReject}
              </button>
              <button onClick={() => setRejecting(false)} className="rounded-lg px-5 py-3">{t.cancel}</button>
            </div>
          </div>
        )}
        {pending && <SendWithoutApproval id={item.id} />}
        <SourceDocuments fileId={item.file_id} />
        {!pending && <p className="text-slate-600">{t.status} : {item.status}{item.approved_by ? ` · ${t.by} ${item.approved_by}` : ''}</p>}
      </section>
      <WhyPanel why={item.why} />
    </div>
  )
}

export default function Approval() {
  const { t } = useI18n()
  const { itemId } = useParams()
  const item = useOutboxItem(itemId)
  if (item.isLoading) return <p className="text-slate-500">{t.common.loading}</p>
  if (item.isError) return <p role="alert" className="text-red-700">{t.approval.notFound}</p>
  return <ApprovalView key={item.data.id} item={item.data} />
}
