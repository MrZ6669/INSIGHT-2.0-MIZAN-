// Displays or edits a client message. Arabic text is rendered right-to-left.
const RTL = /[؀-ۿ]/

export const isRtl = (text) => RTL.test(text || '')

export default function Draft({ subject, body, editable = false, onChange }) {
  const dir = isRtl(body) ? 'rtl' : 'ltr'
  if (!editable) {
    return (
      <div dir={dir} className={`space-y-2 ${dir === 'rtl' ? 'font-arabic text-right' : ''}`}>
        <p className="font-semibold">{subject}</p>
        <p className="whitespace-pre-wrap">{body}</p>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <input aria-label="Objet" value={subject} dir={isRtl(subject) ? 'rtl' : 'ltr'}
        onChange={(e) => onChange({ subject: e.target.value, body })}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold" />
      <textarea aria-label="Message" value={body} dir={dir} rows={10}
        onChange={(e) => onChange({ subject, body: e.target.value })}
        className={`w-full rounded-lg border border-slate-300 px-3 py-2 ${dir === 'rtl' ? 'font-arabic' : ''}`} />
    </div>
  )
}
