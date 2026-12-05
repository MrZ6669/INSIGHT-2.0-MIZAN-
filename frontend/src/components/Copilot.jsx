import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCopilot } from '../api/queries.js'
import { isRtl } from './Draft.jsx'

const EXAMPLES = ['Combien de messages à valider ?', "Ouvre le journal d'audit",
  'Explique la loi 2005-96', 'Prépare un conseil e-facturation pour Dar Yasmine']

// Side panel. It can only navigate, answer, explain or prepare a draft: approving stays a human click.
export default function Copilot() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [log, setLog] = useState([])
  const ask = useCopilot()
  const navigate = useNavigate()

  const send = (text) => {
    const message = text.trim()
    if (!message || ask.isPending) return
    setLog((l) => [...l, { who: 'me', text: message }])
    setInput('')
    ask.mutate(message, {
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
        className="fixed bottom-6 right-6 rounded-full bg-teal-700 px-5 py-3 font-semibold text-white shadow-lg">
        💬 Copilote
      </button>
    )
  }
  return (
    <aside aria-label="Copilote" className="fixed bottom-0 right-0 top-0 z-10 flex w-96 flex-col border-l bg-white shadow-xl">
      <header className="flex items-center border-b p-3">
        <h2 className="font-semibold">Copilote</h2>
        <button onClick={() => setOpen(false)} className="ml-auto rounded px-2 text-slate-500" aria-label="Fermer">✕</button>
      </header>
      <p className="border-b bg-slate-50 p-2 text-xs text-slate-600">
        Je peux ouvrir un écran, répondre, expliquer une règle ou préparer un brouillon. Je ne peux ni approuver ni envoyer.
      </p>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {log.length === 0 && EXAMPLES.map((e) => (
          <button key={e} onClick={() => send(e)} className="block w-full rounded-lg border px-3 py-2 text-left text-sm hover:bg-slate-50">{e}</button>
        ))}
        {log.map((m, i) => (
          <div key={i} dir={isRtl(m.text) ? 'rtl' : 'ltr'}
            className={`rounded-lg p-2 text-sm ${m.who === 'me' ? 'ml-8 bg-teal-50' : 'mr-8 bg-slate-100'}`}>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.sources?.length > 0 && <p className="mt-1 text-xs text-slate-500">Sources : {m.sources.map((s) => s.title).join(' · ')}</p>}
          </div>
        ))}
        {ask.isPending && <p className="text-sm text-slate-500">…</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2 border-t p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} dir="auto" aria-label="Message au copilote"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2" placeholder="Votre question…" />
        <button disabled={ask.isPending} className="rounded-lg bg-teal-700 px-3 font-semibold text-white disabled:opacity-40">→</button>
      </form>
    </aside>
  )
}
