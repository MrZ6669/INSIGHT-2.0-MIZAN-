import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCopilot } from '../api/queries.js'
import { useI18n } from '../i18n/index.jsx'
import { isRtl } from './Draft.jsx'

// Side panel for every role. It can only navigate, answer, explain or prepare a draft (the server decides
// what each role may do). It answers in the UI language; approving stays a human click.
export default function Copilot({ role = 'accountant' }) {
  const { t, lang } = useI18n()
  const c = t.copilot
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [log, setLog] = useState([])
  const ask = useCopilot()
  const navigate = useNavigate()
  const intro = role === 'client' ? c.introClient : role === 'admin' ? c.introAdmin : c.intro

  const send = (text) => {
    const message = text.trim()
    if (!message || ask.isPending) return
    setLog((l) => [...l, { who: 'me', text: message }])
    setInput('')
    ask.mutate({ message, lang }, {
      onSuccess: (r) => {
        setLog((l) => [...l, { who: 'bot', text: r.answer, sources: r.sources }])
        if (r.navigate) navigate(r.navigate)
      },
      onError: (e) => setLog((l) => [...l, { who: 'bot', text: e.message }]),
    })
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)}
        className="fixed bottom-6 end-6 rounded-full bg-teal-700 px-5 py-3 font-semibold text-white shadow-lg">
        {c.open}
      </button>
    )
  }
  return (
    <aside aria-label={c.title} className="fixed bottom-0 end-0 top-0 z-10 flex w-full max-w-sm flex-col border-s bg-white shadow-xl">
      <header className="flex items-center border-b p-3">
        <h2 className="font-semibold">{c.title}</h2>
        <button onClick={() => setOpen(false)} className="ms-auto rounded px-2 text-slate-500" aria-label={c.close}>✕</button>
      </header>
      <p className="border-b bg-slate-50 p-2 text-xs text-slate-600">{intro}</p>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {log.length === 0 && (c.examples[role] ?? c.examples.accountant).map((e) => (
          <button key={e} onClick={() => send(e)} className="block w-full rounded-lg border px-3 py-2 text-start text-sm hover:bg-slate-50">{e}</button>
        ))}
        {log.map((m, i) => (
          <div key={i} dir={isRtl(m.text) ? 'rtl' : 'ltr'}
            className={`rounded-lg p-2 text-start text-sm ${m.who === 'me' ? 'ms-8 bg-teal-50' : 'me-8 bg-slate-100'}`}>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.sources?.length > 0 && <p className="mt-1 text-xs text-slate-500">{c.sources} : {m.sources.map((s) => s.title).join(' · ')}</p>}
          </div>
        ))}
        {ask.isPending && <p className="text-sm text-slate-500">…</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2 border-t p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} dir="auto" aria-label={c.label}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2" placeholder={c.placeholder} />
        <button disabled={ask.isPending} aria-label={t.common.send}
          className="rounded-lg bg-teal-700 px-3 font-semibold text-white disabled:opacity-40">{lang === 'ar' ? '←' : '→'}</button>
      </form>
    </aside>
  )
}
