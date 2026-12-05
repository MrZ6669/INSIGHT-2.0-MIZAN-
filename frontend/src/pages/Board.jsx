import { Link } from 'react-router-dom'
import { useFiles } from '../api/queries.js'
import StatusBadge from '../components/StatusBadge.jsx'
import { fr } from '../i18n/fr.js'

// Display grouping only: the backend owns states and transitions.
const COLUMNS = [
  { key: 'needsHuman', states: ['NEEDS_HUMAN'], lane: 'border-red-300 bg-red-50' },
  { key: 'received', states: ['RECEIVED', 'CLASSIFIED', 'CHECKING_DOCS', 'EXTRACTING', 'VALIDATED', 'DRAFTED'] },
  { key: 'waitingDocs', states: ['WAITING_DOCS'] },
  { key: 'waitingValidation', states: ['WAITING_VALIDATION', 'EDITED', 'REJECTED', 'APPROVED'] },
  { key: 'done', states: ['SENT', 'DONE'] },
]

function FileCard({ f }) {
  return (
    <Link to={`/dossiers/${f.id}`} className="block space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{f.client_name ?? 'Client inconnu'}</h3>
        {f.urgency === 'high' && <span className="text-sm font-semibold text-red-700">⚑ {fr.urgency.high}</span>}
      </div>
      <p className="text-sm text-slate-600">
        {f.type ? fr.types[f.type] : 'Classification en cours…'}
        {f.language && ` · ${fr.languages[f.language]}`}
      </p>
      <StatusBadge state={f.state} />
      {f.state_reason && <p className="text-xs text-slate-500">{f.state_reason}</p>}
    </Link>
  )
}

export default function Board() {
  const files = useFiles()
  if (files.isLoading) return <p className="text-slate-500">{fr.board.loading}</p>
  if (files.isError) return <p role="alert" className="text-red-700">{fr.board.error}</p>
  return (
    <section>
      <h1 className="mb-4 text-2xl font-bold">{fr.board.title}</h1>
      <div className="grid gap-4 md:grid-cols-5">
        {COLUMNS.map((col) => {
          const items = files.data.filter((f) => col.states.includes(f.state))
          return (
            <div key={col.key} className={`rounded-2xl border p-3 ${col.lane ?? 'border-slate-200 bg-slate-100'}`}>
              <h2 className="mb-3 font-semibold">{fr.board.columns[col.key]} ({items.length})</h2>
              <div className="space-y-3">
                {items.length === 0 && <p className="text-sm text-slate-500">{fr.board.empty}</p>}
                {items.map((f) => <FileCard key={f.id} f={f} />)}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
