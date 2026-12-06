// Accountant: one folder per client (documents filed by folder, monthly tracking, request a document)
// and the tax calendar of all clients. Every action is checked and logged by the server.
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Briefcase, CalendarDays, ChevronRight, FolderOpen } from 'lucide-react'
import { previewUrl, useAskMissing, useClientFolder, useClients, useFolderUpload, useSetWorkflow, useTaxCalendar } from '../api/queries.js'
import FolderBrowser, { folderName, leafFolders } from '../components/FolderBrowser.jsx'
import { Badge, Card, PageHeader, inputCls, primaryBtn } from '../components/ui.jsx'
import { fmt, useI18n } from '../i18n/index.jsx'

export function ClientFolderList() {
  const { t } = useI18n()
  const clients = useClients()
  return (
    <section>
      <PageHeader title={t.dms.title} subtitle={t.dms.subtitle} icon={Briefcase} />
      {clients.isLoading && <p className="text-slate-500">{t.common.loading}</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {clients.data?.map((c) => (
          <Link key={c.id} to={`/dossiers-clients/${c.id}`}>
            <Card className="h-full transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-elevated">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-sm font-semibold uppercase text-white">
                  {c.display_name.slice(0, 2)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-ink">{c.display_name}</h2>
                  <p className="mt-1 flex flex-wrap gap-1.5">
                    {c.regime && <Badge>{c.regime}</Badge>}
                    {c.preferred_language && <Badge variant="primary">{t.languages[c.preferred_language] ?? c.preferred_language}</Badge>}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 rtl:rotate-180" aria-hidden="true" />
              </div>
              <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-dark">
                <FolderOpen className="h-4 w-4" aria-hidden="true" /> {t.dms.open}
              </p>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function WorkflowStepper({ rows, editable = false, onSet, pending }) {
  const { t } = useI18n()
  const w = t.dms.workflow
  const [period, setPeriod] = useState(rows[0]?.period ?? new Date().toISOString().slice(0, 7))  // latest month first
  const current = rows.find((r) => r.period === period)?.stage ?? 0
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="flex-1 font-semibold text-ink">{w.title}</h2>
        <label className="text-sm text-slate-600">{t.dms.period}
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} dir="ltr"
            className="ms-2 rounded-xl border border-slate-300 px-2 py-1.5" />
        </label>
      </div>
      {current === 0 && <p className="text-sm text-slate-500">{w.none}</p>}
      <ol className="grid gap-2 md:grid-cols-7">
        {w.stages.map((label, i) => {
          const n = i + 1
          const done = n <= current
          return (
            <li key={label}>
              <button type="button" disabled={!editable || pending} onClick={() => onSet?.({ period, stage: n })}
                className={`flex h-full w-full flex-col items-start gap-2 rounded-xl border p-3 text-start text-xs transition ${
                  done ? 'border-green-600/30 bg-green-600/10 text-green-800' : 'border-slate-200 bg-white text-slate-600'} ${
                  n === current ? 'ring-2 ring-brand/40' : ''} ${editable ? 'hover:border-brand/50' : 'cursor-default'}`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${done ? 'bg-green-600 text-white' : 'bg-slate-100'}`}>{done ? '✓' : n}</span>
                <span className="font-medium">{label}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {editable && <p className="text-xs text-slate-500">{w.stage} · {w.update}</p>}
      {rows.length > 0 && (
        <p className="flex flex-wrap gap-2 text-xs text-slate-500">
          {rows.map((r) => <button key={r.period} onClick={() => setPeriod(r.period)} className="rounded-full border px-2 py-0.5" dir="ltr">{r.period} · {r.stage}/7</button>)}
        </p>
      )}
    </Card>
  )
}

function MissingForm({ clientId, tree }) {
  const { t } = useI18n()
  const m = t.dms.missing
  const ask = useAskMissing(clientId)
  const empty = { label: '', reason: '', deadline: '', folder: '', period: new Date().toISOString().slice(0, 7) }
  const [f, setF] = useState(empty)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const leaves = leafFolders(tree)
  const periodic = leaves.find((l) => l.key === f.folder)?.periodic
  const submit = (e) => {
    e.preventDefault()
    ask.mutate({ label: f.label, reason: f.reason, deadline: f.deadline || null, folder: f.folder || null,
      period: periodic ? f.period : null }, { onSuccess: () => setF(empty) })
  }
  return (
    <Card>
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <p className="rounded-xl bg-violet-600/10 p-3 text-sm text-violet-800 md:col-span-2">🔒 {m.gate}</p>
        <label className="text-sm font-medium text-slate-700">{m.label}
          <input value={f.label} onChange={set('label')} required minLength={2} maxLength={255} dir="auto" className={inputCls} />
        </label>
        <label className="text-sm font-medium text-slate-700">{m.deadline}
          <input type="date" value={f.deadline} onChange={set('deadline')} dir="ltr" className={inputCls} />
        </label>
        <label className="text-sm font-medium text-slate-700 md:col-span-2">{m.reason}
          <textarea value={f.reason} onChange={set('reason')} required minLength={2} maxLength={500} rows={2} dir="auto" className={inputCls} />
        </label>
        <label className="text-sm font-medium text-slate-700">{t.dms.folder}
          <select value={f.folder} onChange={set('folder')} className={inputCls}>
            <option value="">{t.dms.choose}</option>
            {leaves.map((l) => <option key={l.key} value={l.key}>{folderName(t, l.key)}</option>)}
          </select>
        </label>
        {periodic && (
          <label className="text-sm font-medium text-slate-700">{t.dms.period}
            <input type="month" value={f.period} onChange={set('period')} required dir="ltr" className={inputCls} />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button disabled={ask.isPending} className={primaryBtn}>{m.submit}</button>
          {ask.isSuccess && <span role="status" className="text-sm text-green-800">✓ {m.done} <Link to={`/validation/${ask.data.outbox_id}`} className="font-semibold underline">{t.nav.approvals} →</Link></span>}
          {ask.isError && <span role="alert" className="text-sm text-red-700">{ask.error.message}</span>}
        </div>
      </form>
    </Card>
  )
}

export function ClientWorkspace() {
  const { clientId } = useParams()
  const { t } = useI18n()
  const folder = useClientFolder(clientId)
  const upload = useFolderUpload(clientId)
  const setWorkflow = useSetWorkflow(clientId)
  const [tab, setTab] = useState('documents')
  if (folder.isLoading) return <p className="text-slate-500">{t.common.loading}</p>
  if (folder.isError) return <p role="alert" className="text-red-700">{t.file.notFound}</p>
  const data = folder.data
  return (
    <section>
      <Link to="/dossiers-clients" className="mb-3 inline-block text-sm text-slate-500 hover:text-ink">{t.common.back}</Link>
      <PageHeader title={data.client.name} subtitle={fmt(t.dms.docs, { n: data.documents.length })} icon={FolderOpen} />
      <div role="tablist" className="mb-5 flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
        {Object.entries(t.dms.tabs).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? 'bg-white text-ink shadow-card' : 'text-slate-600 hover:text-ink'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'documents' && <FolderBrowser tree={data.tree} documents={data.documents} uploadMutation={upload} previewUrl={previewUrl} accountant />}
      {tab === 'workflow' && <WorkflowStepper rows={data.workflow} editable onSet={(b) => setWorkflow.mutate(b)} pending={setWorkflow.isPending} />}
      {tab === 'missing' && <MissingForm clientId={clientId} tree={data.tree} />}
    </section>
  )
}

export function ObligationList({ items }) {
  const { t, locale } = useI18n()
  const c = t.dms.calendar
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((o) => (
        <li key={o.key} className="flex flex-wrap items-center gap-3 py-3">
          <span className={`flex h-12 w-12 flex-col items-center justify-center rounded-xl text-xs font-semibold ${o.days_left <= 7 ? 'bg-red-600/10 text-red-700' : 'bg-blue-500/10 text-blue-700'}`}>
            <span className="text-base leading-none">{new Date(o.due).getDate()}</span>
            <span>{new Date(o.due).toLocaleDateString(locale, { month: 'short' })}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">{c.obligations[o.key] ?? o.key}</p>
            <p className="text-xs text-slate-500">{c.due} {new Date(o.due).toLocaleDateString(locale)} · {fmt(c.daysLeft, { n: o.days_left })}</p>
          </div>
          {o.to_confirm && <Badge variant="warning">{c.toConfirm}</Badge>}
        </li>
      ))}
    </ul>
  )
}

export function TaxCalendar() {
  const { t } = useI18n()
  const c = t.dms.calendar
  const cal = useTaxCalendar()
  return (
    <section>
      <PageHeader title={c.title} subtitle={c.subtitle} icon={CalendarDays} />
      <p className="mb-5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-900">⚠ {c.warning}</p>
      {cal.isLoading && <p className="text-slate-500">{t.common.loading}</p>}
      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {cal.data?.map((row) => (
          <Card key={row.client_id}>
            <Link to={`/dossiers-clients/${row.client_id}`} className="font-semibold text-ink hover:text-brand-dark">{row.client_name}</Link>
            <ObligationList items={row.obligations} />
          </Card>
        ))}
      </div>
    </section>
  )
}
