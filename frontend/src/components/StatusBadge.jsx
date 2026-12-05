import { fr } from '../i18n/fr.js'

// Status is always written in words with an icon: colour is never the only signal.
const STYLES = {
  NEEDS_HUMAN: ['bg-red-100 text-red-800', '⚠'],
  WAITING_DOCS: ['bg-amber-100 text-amber-900', '⏳'],
  WAITING_VALIDATION: ['bg-blue-100 text-blue-900', '✎'],
  DONE: ['bg-green-100 text-green-900', '✓'],
  SENT: ['bg-green-100 text-green-900', '✉'],
}

export default function StatusBadge({ state }) {
  const [cls, icon] = STYLES[state] ?? ['bg-slate-100 text-slate-800', '•']
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium ${cls}`}>
      <span aria-hidden="true">{icon}</span>
      {fr.states[state] ?? state}
    </span>
  )
}
