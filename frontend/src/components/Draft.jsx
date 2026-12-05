// Displays or edits a client message. Arabic text is rendered right-to-left.
import { useI18n } from '../i18n/index.jsx'

const RTL = /[؀-ۿ]/

export const isRtl = (text) => RTL.test(text || '')

export default function Draft({ subject, body, editable = false, onChange }) {
  const { t } = useI18n()
  const dir = isRtl(body) ? 'rtl' : 'ltr'
  if (!editable) {
    return (
      <div dir={dir} className={`space-y-2 text-start ${dir === 'rtl' ? 'font-arabic' : ''}`}>
        <p className="font-semibold">{subject}</p>
        <p className="whitespace-pre-wrap">{body}</p>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <input aria-label={t.approval.subject} value={subject} dir={isRtl(subject) ? 'rtl' : 'ltr'}
        onChange={(e) => onChange({ subject: e.target.value, body })}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold" />
      <textarea aria-label={t.approval.body} value={body} dir={dir} rows={10}
        onChange={(e) => onChange({ subject, body: e.target.value })}
        className={`w-full rounded-lg border border-slate-300 px-3 py-2 ${dir === 'rtl' ? 'font-arabic' : ''}`} />
    </div>
  )
}
