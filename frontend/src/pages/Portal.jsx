// Client portal: the client's own files, the messages the firm sent, new requests and missing documents.
// The server only ever returns this client's data, with neutral statuses (never alerts or notes).
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  useLegalBasis, useMe, usePortalDocuments, usePortalEinvoice, usePortalFile, usePortalFiles, usePortalRequest,
} from '../api/queries.js'
import Draft from '../components/Draft.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { CheckCircle2, Clock, FilePlus2, FolderOpen, Hand, Plus, ShieldCheck } from 'lucide-react'
import { PageHeader, StatCard } from '../components/ui.jsx'
import { fmt, useI18n } from '../i18n/index.jsx'
import { ReadinessCard } from './Clients.jsx'

const ACCEPT = '.pdf,.xml,.jpg,.jpeg,.png'
const date = (iso, locale) => (iso ? new Date(iso).toLocaleDateString(locale, { timeZone: 'Africa/Tunis' }) : '')

function FilePicker({ files, setFiles, label, inputKey }) {
  const { t } = useI18n()
  return (
    <label className="block">
      <span className="text-sm text-slate-600">{label}</span>
      <input key={inputKey} type="file" multiple accept={ACCEPT} onChange={(e) => setFiles([...e.target.files])}
        className="mt-1 block w-full text-sm" />
      {files.length > 0 && <span className="text-sm text-slate-500">{fmt(t.common.files, { n: files.length })}</span>}
    </label>
  )
}

export function PortalHome() {
  const { t, locale } = useI18n()
  const p = t.portal
  const me = useMe()
  const files = usePortalFiles()
  const waiting = files.data?.filter((f) => f.status === 'waiting_for_you') ?? []
  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <PageHeader title={fmt(p.welcome, { name: me.data?.client_name ?? me.data?.username })} subtitle={p.privacy} icon={FolderOpen}
        actions={(
          <Link to="/nouvelle-demande" className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 font-semibold text-white shadow-elevated hover:bg-blue-950">
            <Plus className="h-4 w-4" aria-hidden="true" /> {p.newRequest}
          </Link>
        )} />
      {files.data && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[['in_progress', Clock, 'primary'], ['waiting_for_you', Hand, 'warning'], ['done', CheckCircle2, 'success']].map(([k, Icon, tone]) => (
            <StatCard key={k} label={p.status[k]} icon={Icon} tone={tone} value={files.data.filter((f) => f.status === k).length} />
          ))}
        </div>
      )}
      {waiting.length > 0 && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-amber-900">
          ✋ {p.statusHelp.waiting_for_you}
        </div>
      )}
      <h2 className="text-lg font-semibold">{p.title}</h2>
      {files.isLoading && <p className="text-slate-500">{t.common.loading}</p>}
      {files.isError && <p role="alert" className="text-red-700">{t.common.error}</p>}
      {files.data?.length === 0 && <p className="text-slate-500">{p.empty}</p>}
      <ul className="space-y-3">
        {files.data?.map((f) => (
          <li key={f.id}>
            <Link to={`/dossiers/${f.id}`}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-card transition hover:border-brand/50 hover:shadow-elevated">
              <div>
                <p className="font-semibold">{f.type ? t.types[f.type] : p.file}</p>
                <p className="text-sm text-slate-500">{fmt(p.created, { date: date(f.created_at, locale) })}</p>
              </div>
              <span className="ms-auto flex items-center gap-3">
                {f.messages > 0 && <span className="text-sm text-slate-600">✉ {fmt(p.messages, { n: f.messages })}</span>}
                <StatusBadge state={f.status} portal />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function PortalNewRequest() {
  const { t } = useI18n()
  const p = t.portal
  const create = usePortalRequest()
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [inputKey, setInputKey] = useState(0)
  const submit = (e) => {
    e.preventDefault()
    create.mutate({ text, files }, { onSuccess: () => { setText(''); setFiles([]); setInputKey((k) => k + 1) } })
  }
  return (
    <section className="mx-auto max-w-2xl">
      <PageHeader title={p.requestTitle} icon={FilePlus2} />
      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <label className="block">
          <span className="text-sm text-slate-600">{p.requestText}</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} required rows={6} dir="auto"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <FilePicker files={files} setFiles={setFiles} label={p.requestFiles} inputKey={inputKey} />
        {create.isError && <p role="alert" className="text-sm text-red-700">{create.error.message}</p>}
        {create.isSuccess && (
          <p className="text-sm text-green-800">✓ {p.requestSent}{' '}
            <Link to={`/dossiers/${create.data.file_id}`} className="underline">{p.requestOpen}</Link></p>
        )}
        <button disabled={create.isPending || !text.trim()}
          className="rounded-xl bg-navy shadow-card px-6 py-3 font-semibold text-white disabled:opacity-50">
          {create.isPending ? t.common.loading : t.common.send}
        </button>
        <p className="text-xs text-slate-500">{p.privacy}</p>
      </form>
    </section>
  )
}

function SendMissing({ fileId }) {
  const { t } = useI18n()
  const p = t.portal
  const [files, setFiles] = useState([])
  const send = usePortalDocuments(fileId)
  return (
    <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
      <FilePicker files={files} setFiles={setFiles} label={p.upload} />
      <button disabled={!files.length || send.isPending} onClick={() => send.mutate(files)}
        className="rounded-xl bg-navy shadow-card px-4 py-2 font-semibold text-white disabled:opacity-40">{t.common.send}</button>
      {send.isSuccess && <p className="text-green-800">✓ {p.uploadDone}</p>}
      {send.isError && <p role="alert" className="text-red-700">{send.error.message}</p>}
    </div>
  )
}

export function PortalFile() {
  const { t, locale } = useI18n()
  const p = t.portal
  const { fileId } = useParams()
  const file = usePortalFile(fileId)
  if (file.isLoading) return <p className="text-slate-500">{t.common.loading}</p>
  if (file.isError) return <p role="alert" className="text-red-700">{t.file.notFound}</p>
  const f = file.data
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <Link to="/" className="text-sm text-teal-700 underline">{t.common.back}</Link>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{f.type ? t.types[f.type] : p.file}</h1>
        <StatusBadge state={f.status} portal />
      </header>
      <p className="text-slate-600">{p.statusHelp[f.status]}</p>
      {f.status === 'waiting_for_you' && <SendMissing fileId={f.id} />}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">{p.inbox}</h2>
        {f.messages.length === 0 && <p className="text-slate-500">{p.noMessages}</p>}
        <ol className="space-y-4">
          {f.messages.map((m, i) => (
            <li key={i} className="border-b border-slate-100 pb-3 last:border-0">
              <p className="mb-1 text-xs text-slate-500">{date(m.sent_at, locale)}</p>
              <Draft subject={m.subject} body={m.body} />
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 font-semibold">{p.documents}</h2>
        {f.documents.length === 0 && <p className="text-slate-500">{p.noDocs}</p>}
        <ul className="space-y-1 text-sm">
          {f.documents.map((d, i) => <li key={i}>📄 <span dir="ltr">{d.filename}</span> · {date(d.created_at, locale)}</li>)}
        </ul>
      </div>
    </section>
  )
}

export function PortalEinvoice() {
  const { t } = useI18n()
  const card = usePortalEinvoice()
  const legal = useLegalBasis()
  if (card.isLoading) return <p className="text-slate-500">{t.common.loading}</p>
  if (card.isError) return <p role="alert" className="text-red-700">{t.common.error}</p>
  return (
    <section className="mx-auto max-w-xl space-y-4">
      <PageHeader title={t.portal.einvoiceTitle} icon={ShieldCheck} />
      <ReadinessCard c={{ id: 'me', display_name: card.data.client_name, einvoice: card.data.einvoice }}
        legal={legal.data} canAdvise={false} />
    </section>
  )
}
