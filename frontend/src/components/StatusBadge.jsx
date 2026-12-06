import { useI18n } from '../i18n/index.jsx'

// Status is always written in words with an icon: colour is never the only signal.
const STYLES = {
  NEEDS_HUMAN: ['border-red-600/20 bg-red-600/10 text-red-700', '⚠'],
  WAITING_DOCS: ['border-amber-500/25 bg-amber-500/10 text-amber-800', '⏳'],
  WAITING_VALIDATION: ['border-violet-600/20 bg-violet-600/10 text-violet-700', '✎'],
  DONE: ['border-green-600/20 bg-green-600/10 text-green-700', '✓'],
  SENT: ['border-green-600/20 bg-green-600/10 text-green-700', '✉'],
  // Client portal statuses (neutral on purpose).
  in_progress: ['border-blue-500/20 bg-blue-500/10 text-blue-700', '⏳'],
  waiting_for_you: ['border-amber-500/25 bg-amber-500/10 text-amber-800', '✋'],
  done: ['border-green-600/20 bg-green-600/10 text-green-700', '✓'],
}

export default function StatusBadge({ state, portal = false }) {
  const { t } = useI18n()
  const [cls, icon] = STYLES[state] ?? ['border-slate-200 bg-slate-100 text-slate-700', '•']
  const label = portal ? t.portal.status[state] : t.states[state]
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      <span aria-hidden="true">{icon}</span>
      {label ?? state}
    </span>
  )
}
