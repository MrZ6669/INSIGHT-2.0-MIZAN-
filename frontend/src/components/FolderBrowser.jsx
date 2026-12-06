// Document folders of one client, shared by the accountant (all documents, agent status, upload with
// visibility) and the client (own visible documents only). The server decides what each role receives.
import { useMemo, useState } from 'react'
import { ChevronDown, Eye, FileText, Folder, FolderOpen, Search, Upload } from 'lucide-react'
import { fmt, useI18n } from '../i18n/index.jsx'
import { Badge, Card, Modal, inputCls, primaryBtn } from './ui.jsx'

const ACCEPT = '.pdf,.xml,.jpg,.jpeg,.png'
const STATUS_TONE = { present: 'success', pending: 'primary', unreadable: 'warning', invalid: 'danger', missing: 'danger' }
const money = (m, locale) => (m == null ? '—' : `${(m / 1000).toLocaleString(locale, { minimumFractionDigits: 3 })} TND`)

export function folderName(t, key) {
  if (!key) return ''
  const [root, sub] = key.split('/')
  return sub ? `${t.dms.folders[root]} · ${t.dms.subs[sub]}` : t.dms.folders[root] ?? key
}

const leafName = (t, key) => {
  const [root, sub] = (key ?? '').split('/')
  return sub ? t.dms.subs[sub] : t.dms.folders[root] ?? key
}

export function leafFolders(tree) {
  return tree.flatMap((n) => (n.subs.length ? n.subs.map((s) => ({ key: `${n.key}/${s}`, periodic: n.periodic })) : [{ key: n.key, periodic: n.periodic }]))
}

const thisMonth = () => new Date().toISOString().slice(0, 7)

export function UploadForm({ tree, mutation, accountant = false, onDone, initialFolder }) {
  const { t } = useI18n()
  const d = t.dms
  const leaves = leafFolders(tree)
  const [folder, setFolder] = useState(initialFolder ?? leaves[0]?.key ?? '')
  const [period, setPeriod] = useState(thisMonth())
  const [note, setNote] = useState('')
  const [visible, setVisible] = useState(true)
  const [files, setFiles] = useState([])
  const periodic = leaves.find((l) => l.key === folder)?.periodic
  const submit = (e) => {
    e.preventDefault()
    const fields = { folder, period: periodic ? period : '', note, ...(accountant ? { client_visible: visible } : {}) }
    mutation.mutate({ ...fields, files }, { onSuccess: () => { setFiles([]); setNote(''); onDone?.() } })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700">{d.folder}
        <select value={folder} onChange={(e) => setFolder(e.target.value)} className={inputCls}>
          {leaves.map((l) => <option key={l.key} value={l.key}>{folderName(t, l.key)}</option>)}
        </select>
      </label>
      {periodic && (
        <label className="block text-sm font-medium text-slate-700">{d.period}
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} required className={inputCls} dir="ltr" />
        </label>
      )}
      <label className="block text-sm font-medium text-slate-700">{d.note}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} dir="auto" className={inputCls} />
      </label>
      <label className="block text-sm font-medium text-slate-700">{d.files}
        <input type="file" multiple required accept={ACCEPT} onChange={(e) => setFiles([...e.target.files])}
          className="mt-1 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm" />
      </label>
      {accountant && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="h-4 w-4" />
          {d.visible}
        </label>
      )}
      {mutation.isError && <p role="alert" className="text-sm text-red-700">{mutation.error.message}</p>}
      <button disabled={mutation.isPending || !files.length} className={`${primaryBtn} w-full`}>
        <Upload className="h-4 w-4" aria-hidden="true" /> {d.upload}
      </button>
    </form>
  )
}

function Preview({ doc, url, onClose }) {
  const img = /\.(jpe?g|png)$/i.test(doc?.filename ?? '')
  return (
    <Modal open={!!doc} onClose={onClose} title={doc?.filename ?? ''} wide>
      {doc && (img
        ? <img src={url(doc.id)} alt={doc.filename} className="max-h-[70vh] w-full rounded-lg border object-contain" />
        : <iframe src={url(doc.id)} title={doc.filename} className="h-[70vh] w-full rounded-lg border bg-white" />)}
    </Modal>
  )
}

export default function FolderBrowser({ tree, documents, uploadMutation, previewUrl, accountant = false }) {
  const { t, locale } = useI18n()
  const d = t.dms
  const [active, setActive] = useState('all')
  const [open, setOpen] = useState('02_comptabilite_mensuelle')
  const [period, setPeriod] = useState('all')
  const [q, setQ] = useState('')
  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState(null)
  const count = (key) => documents.filter((x) => x.folder === key || x.folder.startsWith(`${key}/`)).length
  const periods = useMemo(() => [...new Set(documents.map((x) => x.period).filter(Boolean))].sort().reverse(), [documents])
  const shown = documents.filter((x) => (active === 'all' || x.folder === active || x.folder.startsWith(`${active}/`))
    && (period === 'all' || x.period === period) && x.filename.toLowerCase().includes(q.toLowerCase()))
  const item = (key, label, n, depth = 0, Icon = Folder) => (
    <button key={key} onClick={() => setActive(key)}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-sm ${depth ? 'ps-8' : ''} ${
        active === key ? 'bg-blue-50 font-semibold text-blue-800' : 'text-slate-700 hover:bg-slate-50'}`}>
      <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <span className="flex-1 truncate">{label}</span>
      <span className="rounded-full bg-slate-100 px-1.5 text-[11px] tabular-nums text-slate-600">{n}</span>
    </button>
  )
  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <Card padding="sm" className="h-fit space-y-1">
        {item('all', d.all, documents.length, 0, FolderOpen)}
        {tree.map((n) => (
          <div key={n.key}>
            <div className="flex items-center">
              <div className="flex-1">{item(n.key, d.folders[n.key], count(n.key))}</div>
              {n.subs.length > 0 && (
                <button onClick={() => setOpen(open === n.key ? '' : n.key)} aria-label={d.folders[n.key]} className="p-1 text-slate-400">
                  <ChevronDown className={`h-4 w-4 transition ${open === n.key ? '' : '-rotate-90 rtl:rotate-90'}`} />
                </button>
              )}
            </div>
            {open === n.key && n.subs.map((s) => item(`${n.key}/${s}`, d.subs[s], count(`${n.key}/${s}`), 1))}
          </div>
        ))}
      </Card>
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.search} aria-label={d.search}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pe-3 ps-9 text-sm focus:border-brand focus:outline-none" />
          </label>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label={d.period}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="all">{d.period} · {d.allPeriods}</option>
            {periods.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          {uploadMutation && (
            <button onClick={() => setUploading(true)} className={primaryBtn}><Upload className="h-4 w-4" aria-hidden="true" /> {d.upload}</button>
          )}
        </div>
        {uploadMutation?.isSuccess && <p role="status" className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">✓ {d.uploaded}</p>}
        <Card padding="none" className="overflow-x-auto">
          {shown.length === 0 ? <p className="p-6 text-center text-slate-500">{d.empty}</p> : (
            <table className="w-full min-w-[880px] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>{d.columns.filter((_, i) => accountant || (i !== 4 && i !== 5)).map((h) => <th key={h} className="px-4 py-2.5 text-start font-medium">{h}</th>)}<th /></tr>
              </thead>
              <tbody>
                {shown.map((x) => (
                  <tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2 whitespace-nowrap font-medium text-ink" dir="ltr">
                        <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />{x.filename}
                      </span>
                      {accountant && !x.client_visible && <Badge variant="violet" className="mt-1">{d.firmOnly}</Badge>}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600" title={folderName(t, x.folder)}>{leafName(t, x.folder)}{accountant && x.auto_filed && <span className="block text-xs text-slate-400">{d.auto}</span>}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-600" dir="ltr">{x.period ?? '—'}</td>
                    <td className="px-4 py-2.5"><Badge variant={x.uploaded_by === 'accountant' ? 'primary' : 'neutral'}>{d.by[x.uploaded_by] ?? x.uploaded_by}</Badge></td>
                    {accountant && <td className="px-4 py-2.5"><Badge variant={STATUS_TONE[x.status] ?? 'neutral'}>{t.file.docStatus[x.status] ?? x.status}</Badge></td>}
                    {accountant && <td className="whitespace-nowrap px-4 py-2.5 tabular-nums" dir="ltr">{money(x.ttc_m, locale)}</td>}
                    <td className="px-4 py-2.5 tabular-nums text-slate-600">{new Date(x.created_at).toLocaleDateString(locale)}</td>
                    <td className="px-4 py-2.5 text-end">
                      <button onClick={() => setPreview(x)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-brand-dark hover:bg-blue-50">
                        <Eye className="h-4 w-4" aria-hidden="true" /> {d.preview}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <p className="text-xs text-slate-500">{fmt(d.docs, { n: shown.length })}</p>
      </div>
      <Modal open={uploading} onClose={() => setUploading(false)} title={d.upload}>
        <UploadForm tree={tree} mutation={uploadMutation ?? {}} accountant={accountant} onDone={() => setUploading(false)}
          initialFolder={leafFolders(tree).some((l) => l.key === active) ? active : undefined} />
      </Modal>
      <Preview doc={preview} url={previewUrl} onClose={() => setPreview(null)} />
    </div>
  )
}
