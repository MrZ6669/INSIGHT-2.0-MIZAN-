import { fr } from '../i18n/fr.js'

// "Base légale : …" with a plain-language explanation. TODO(confirm) is shown as such, never hidden.
export default function LegalBasis({ basis }) {
  if (!basis) return null
  const todo = basis.article?.includes('TODO')
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-700">
        {fr.alerts.legal} : {basis.text_title}{basis.article && !todo ? `, ${basis.article}` : ''}
        {todo && <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-900">article à confirmer</span>}
      </summary>
      <p className="mt-1 text-slate-600">{basis.plain_explanation_fr}</p>
      <p className="text-xs text-slate-500">{basis.status_note}</p>
    </details>
  )
}
