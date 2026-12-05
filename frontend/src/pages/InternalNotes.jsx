import { Link } from 'react-router-dom'
import { useCloseNote, useNotes } from '../api/queries.js'
import { fr } from '../i18n/fr.js'

const t = fr.notes

export function NoteCard({ note }) {
  const close = useCloseNote()
  return (
    <article className="space-y-2 rounded-xl border border-purple-200 bg-purple-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-purple-900">🔒 {t.banner}</p>
      {note.client_name && <p className="font-semibold">{note.client_name}</p>}
      <p className="whitespace-pre-wrap">{note.summary}</p>
      <p className="text-sm text-slate-600">Recommandation : revue interne · {note.signals.length} signal(s)</p>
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
  const notes = useNotes()
  if (notes.isLoading) return <p className="text-slate-500">Chargement…</p>
  if (notes.isError) return <p role="alert" className="text-red-700">Impossible de charger les notes.</p>
  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t.title}</h1>
      {notes.data.length === 0 && <p className="text-slate-500">{t.empty}</p>}
      {notes.data.map((n) => <NoteCard key={n.id} note={n} />)}
    </section>
  )
}
