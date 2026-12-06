import { Link } from 'react-router-dom'
import { useCloseNote, useNotes } from '../api/queries.js'
import { fmt, useI18n } from '../i18n/index.jsx'
import { NotebookPen } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'

export function NoteCard({ note }) {
  const t = useI18n().t.notes
  const close = useCloseNote()
  return (
    <article className="space-y-2 rounded-xl border border-purple-200 bg-purple-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-purple-900">🔒 {t.banner}</p>
      {note.client_name && <p className="font-semibold">{note.client_name}</p>}
      <p className="whitespace-pre-wrap" dir="auto">{note.summary}</p>
      <p className="text-sm text-slate-600">{fmt(t.recommendation, { n: note.signals.length })}</p>
      <div className="flex gap-3">
        {note.status === 'open' && (
          <button disabled={close.isPending} onClick={() => close.mutate(note.id)}
            className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium shadow-sm disabled:opacity-40">{t.close}</button>
        )}
        <Link to={`/dossiers/${note.file_id}`} className="py-1.5 text-sm text-teal-700 underline">{t.file}</Link>
      </div>
    </article>
  )
}

export default function InternalNotes() {
  const { t: all } = useI18n()
  const t = all.notes
  const notes = useNotes()
  if (notes.isLoading) return <p className="text-slate-500">{all.common.loading}</p>
  if (notes.isError) return <p role="alert" className="text-red-700">{t.loadError}</p>
  return (
    <section className="max-w-3xl space-y-4">
      <PageHeader title={t.title} icon={NotebookPen} />
      {notes.data.length === 0 && <p className="text-slate-500">{t.empty}</p>}
      {notes.data.map((n) => <NoteCard key={n.id} note={n} />)}
    </section>
  )
}
