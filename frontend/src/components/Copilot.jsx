import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send, Sparkles, X } from 'lucide-react'
import { useCopilot } from '../api/queries.js'
import { useI18n } from '../i18n/index.jsx'
import { isRtl } from './Draft.jsx'

// Side panel for every role. It can only navigate, answer, explain or prepare a draft (the server decides
// what each role may do). It answers in the UI language; approving stays a human click.
export default function Copilot({ role = 'accountant', open, onClose }) {
  const { t, lang } = useI18n()
  const c = t.copilot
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

  if (!open) return null
  return (
    <>
    <div className="fixed inset-0 z-30 bg-slate-900/20" onClick={onClose} aria-hidden="true" />
    <aside aria-label={c.title} className="animate-in fixed bottom-0 end-0 top-0 z-40 flex w-full max-w-md flex-col border-s border-slate-200 bg-white shadow-elevated">
      <header className="flex items-center gap-3 bg-gradient-to-r from-navy to-violet-brand p-4 text-white">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15"><Sparkles className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <h2 className="font-semibold">{c.title}</h2>
          <p className="text-xs text-blue-100">MIZAN AI</p>
        </div>
        <button onClick={onClose} className="ms-auto rounded-lg p-1.5 hover:bg-white/15" aria-label={c.close}><X className="h-5 w-5" /></button>
      </header>
      <p className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">{intro}</p>
      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {log.length === 0 && (c.examples[role] ?? c.examples.accountant).map((e) => (
          <button key={e} onClick={() => send(e)} className="block w-full rounded-xl border border-slate-200 px-3 py-2.5 text-start text-sm text-slate-700 hover:border-brand/40 hover:bg-blue-50">{e}</button>
        ))}
        {log.map((m, i) => (
          <div key={i} dir={isRtl(m.text) ? 'rtl' : 'ltr'}
            className={`rounded-2xl px-3.5 py-2.5 text-start text-sm ${m.who === 'me' ? 'ms-10 bg-navy text-white' : 'me-10 border border-slate-200 bg-slate-50'}`}>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.sources?.length > 0 && <p className="mt-1 text-xs text-slate-500">{c.sources} : {m.sources.map((s) => s.title).join(' · ')}</p>}
          </div>
        ))}
        {ask.isPending && <p className="text-sm text-slate-500">…</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2 border-t border-slate-100 p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} dir="auto" aria-label={c.label}
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" placeholder={c.placeholder} />
        <button disabled={ask.isPending} aria-label={t.common.send}
          className="rounded-xl bg-navy px-3 text-white disabled:opacity-40"><Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /></button>
      </form>
    </aside>
    </>
  )
}
