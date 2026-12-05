import { Link } from 'react-router-dom'
import { useFiles, useScanInbox } from '../api/queries.js'
import StatusBadge from '../components/StatusBadge.jsx'
import { fmt, useI18n } from '../i18n/index.jsx'

// Display grouping only: the backend owns states and transitions.
const COLUMNS = [
  { key: 'needsHuman', states: ['NEEDS_HUMAN'], lane: 'border-red-300 bg-red-50' },
  { key: 'received', states: ['RECEIVED', 'CLASSIFIED', 'CHECKING_DOCS', 'EXTRACTING', 'VALIDATED', 'DRAFTED'] },
  { key: 'waitingDocs', states: ['WAITING_DOCS'] },
  { key: 'waitingValidation', states: ['WAITING_VALIDATION', 'EDITED', 'REJECTED', 'APPROVED'] },
  { key: 'done', states: ['SENT', 'DONE'] },
]

function FileCard({ f }) {
  const { t } = useI18n()
  return (
    <Link to={`/dossiers/${f.id}`} className="block space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{f.client_name ?? t.common.unknownClient}</h3>
        <span className="flex gap-1">
          {f.priority >= 3 && <span className="rounded bg-red-100 px-1.5 text-xs font-semibold text-red-800">{t.board.priorityHigh}</span>}
          {f.priority === 2 && <span className="rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">{t.board.priorityWatch}</span>}
          {f.urgency === 'high' && <span className="text-sm font-semibold text-red-700">⚑ {t.urgency.high}</span>}
        </span>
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
    <span className="ms-auto flex items-center gap-2 text-sm">
      {scan.isSuccess && <span className="text-slate-600">{fmt(t.board.newEmails, { n: scan.data.file_ids.length })}</span>}
      <button onClick={() => scan.mutate()} disabled={scan.isPending}
        className="rounded-lg border border-teal-700 px-3 py-1.5 font-semibold text-teal-700 disabled:opacity-40">
        {t.board.inbox}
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
      <div className="mb-4 flex items-center">
        <h1 className="text-2xl font-bold">{t.board.title}</h1>
        <InboxButton />
      </div>
      <div className="grid gap-4 md:grid-cols-5">
        {COLUMNS.map((col) => {
          const items = files.data.filter((f) => col.states.includes(f.state))
          return (
            <div key={col.key} className={`rounded-2xl border p-3 ${col.lane ?? 'border-slate-200 bg-slate-100'}`}>
              <h2 className="mb-3 font-semibold">{t.board.columns[col.key]} ({items.length})</h2>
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
