import { useI18n } from '../i18n/index.jsx'

// "Base légale : …" with a plain-language explanation. TODO(confirm) is shown as such, never hidden.
// The catalogue is written in French; other languages say so instead of showing a home-made translation.
export default function LegalBasis({ basis }) {
  const { t, lang } = useI18n()
  if (!basis) return null
  const todo = basis.article?.includes('TODO')
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-700">
        {t.legal.title} : <span dir="auto">{basis.text_title}</span>{basis.article && !todo ? `, ${basis.article}` : ''}
        {todo && <span className="ms-1 rounded bg-amber-100 px-1 text-xs text-amber-900">{t.legal.toConfirm}</span>}
      </summary>
      {lang !== 'fr' && <p className="mt-1 text-xs italic text-slate-500">({t.common.frenchOnly})</p>}
      <p dir="ltr" lang="fr" className="mt-1 text-start text-slate-600">{basis.plain_explanation_fr}</p>
      <p dir="ltr" lang="fr" className="text-start text-xs text-slate-500">{basis.status_note}</p>
    </details>
  )
}
