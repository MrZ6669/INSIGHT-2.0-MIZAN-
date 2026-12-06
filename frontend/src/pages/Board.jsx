import { Link } from 'react-router-dom'
import { useFiles, useScanInbox } from '../api/queries.js'
import StatusBadge from '../components/StatusBadge.jsx'
import { AlertOctagon, CheckCircle2, Clock, FileInput, LayoutDashboard, Mail } from 'lucide-react'
import { PageHeader, StatCard } from '../components/ui.jsx'
import { fmt, useI18n } from '../i18n/index.jsx'

// Display grouping only: the backend owns states and transitions.
const COLUMNS = [
  { key: 'needsHuman', states: ['NEEDS_HUMAN'], lane: 'border-red-200 bg-red-50/70', icon: AlertOctagon, tone: 'danger' },
  { key: 'received', states: ['RECEIVED', 'CLASSIFIED', 'CHECKING_DOCS', 'EXTRACTING', 'VALIDATED', 'DRAFTED'], icon: FileInput, tone: 'primary' },
  { key: 'waitingDocs', states: ['WAITING_DOCS'], icon: Clock, tone: 'warning' },
  { key: 'waitingValidation', states: ['WAITING_VALIDATION', 'EDITED', 'REJECTED', 'APPROVED'], icon: CheckCircle2, tone: 'violet' },
  { key: 'done', states: ['SENT', 'DONE'], icon: CheckCircle2, tone: 'success' },
]

function FileCard({ f }) {
  const { t } = useI18n()
  return (
    <Link to={`/dossiers/${f.id}`} className="block space-y-2 rounded-xl border border-slate-200/80 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-elevated">
      <div className="space-y-1.5">
        <span className="flex flex-wrap gap-1 empty:hidden">
          {f.priority >= 3 && <span className="rounded-full bg-red-600/10 px-2 py-0.5 text-[11px] font-semibold text-red-700">{t.board.priorityHigh}</span>}
          {f.priority === 2 && <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{t.board.priorityWatch}</span>}
          {f.urgency === 'high' && <span className="text-xs font-semibold text-red-700">⚑ {t.urgency.high}</span>}
        </span>
        <h3 className="font-semibold leading-snug text-ink">{f.client_name ?? t.common.unknownClient}</h3>
      </div>
      <p className="text-sm text-slate-600">
        {f.type ? t.types[f.type] : t.common.classifying}
        {f.language && ` · ${t.languages[f.language]}`}
      </p>
      <StatusBadge state={f.state} />
      {f.state_reason && <p className="text-xs text-slate-500" dir="auto">{f.state_reason}</p>}
    </Link>
  )
}

function InboxButton() {
  const { t } = useI18n()
  const scan = useScanInbox()
  return (
    <span className="flex items-center gap-2 text-sm">
      {scan.isSuccess && <span className="text-slate-600">{fmt(t.board.newEmails, { n: scan.data.file_ids.length })}</span>}
      <button onClick={() => scan.mutate()} disabled={scan.isPending}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-semibold text-ink shadow-card hover:border-brand/50 disabled:opacity-40">
        <Mail className="h-4 w-4" aria-hidden="true" /> {t.board.inbox.replace(/^✉\s*/, '')}
      </button>
    </span>
  )
}

export default function Board() {
  const { t } = useI18n()
  const files = useFiles()
  if (files.isLoading) return <p className="text-slate-500">{t.board.loading}</p>
  if (files.isError) return <p role="alert" className="text-red-700">{t.board.error}</p>
  return (
    <section>
      <PageHeader title={t.board.title} icon={LayoutDashboard} actions={<InboxButton />} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {COLUMNS.map((col) => (
          <StatCard key={col.key} label={t.board.columns[col.key]} icon={col.icon} tone={col.tone}
            value={files.data.filter((f) => col.states.includes(f.state)).length} />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-5">
        {COLUMNS.map((col) => {
          const items = files.data.filter((f) => col.states.includes(f.state))
          return (
            <div key={col.key} className={`rounded-2xl border p-3 ${col.lane ?? 'border-slate-200/80 bg-slate-100/70'}`}>
              <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-700">
                {t.board.columns[col.key]}
                <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums text-slate-600 shadow-card">{items.length}</span>
              </h2>
              <div className="space-y-3">
                {items.length === 0 && <p className="text-sm text-slate-500">{t.board.empty}</p>}
                {items.map((f) => <FileCard key={f.id} f={f} />)}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
