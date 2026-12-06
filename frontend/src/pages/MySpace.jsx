// Client: own documents by folder, documents the firm asked for, messages received, and tracking
// (monthly progress + tax deadlines). The server only ever returns this client's data.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, FileQuestion, FolderOpen, MessagesSquare, Route } from 'lucide-react'
import {
  myPreviewUrl, useMyCalendar, usePlatform, useMyFolder, useMyFolderUpload, useMyMessages, useMyMissing, useMyWorkflow, usePortalDocuments,
} from '../api/queries.js'
import Draft from '../components/Draft.jsx'
import FolderBrowser, { folderName } from '../components/FolderBrowser.jsx'
import { Badge, Card, PageHeader, primaryBtn } from '../components/ui.jsx'
import { fmt, useI18n } from '../i18n/index.jsx'
import { ObligationList, WorkflowStepper } from './ClientFolders.jsx'

export function MyDocuments() {
  const { t } = useI18n()
  const folder = useMyFolder()
  const upload = useMyFolderUpload()
  const platform = usePlatform()  // the firm can turn folder uploads off (the server refuses them too)
  const canUpload = platform.data?.allow_client_self_upload !== false
  return (
    <section>
      <PageHeader title={t.dms.client.docsTitle} subtitle={t.dms.client.docsSubtitle} icon={FolderOpen} />
      {folder.isLoading && <p className="text-slate-500">{t.common.loading}</p>}
      {folder.data && <FolderBrowser tree={folder.data.tree} documents={folder.data.documents} uploadMutation={canUpload ? upload : null} previewUrl={myPreviewUrl} />}
    </section>
  )
}

function SendRequested({ fileId }) {
  const { t } = useI18n()
  const send = usePortalDocuments(fileId)
  const [files, setFiles] = useState([])
  return (
    <form onSubmit={(e) => { e.preventDefault(); send.mutate(files, { onSuccess: () => setFiles([]) }) }} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="file" multiple required accept=".pdf,.xml,.jpg,.jpeg,.png" onChange={(e) => setFiles([...e.target.files])}
        aria-label={t.dms.client.sendThis} className="min-w-0 flex-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2 text-sm" />
      <button disabled={send.isPending || !files.length} className={primaryBtn}>{t.dms.client.sendThis}</button>
      {send.isError && <span role="alert" className="text-sm text-red-700">{send.error.message}</span>}
    </form>
  )
}

export function MissingDocuments() {
  const { t, locale } = useI18n()
  const c = t.dms.client
  const missing = useMyMissing()
  return (
    <section className="mx-auto max-w-4xl">
      <PageHeader title={c.missingTitle} icon={FileQuestion} />
      {missing.data?.length === 0 && <Card><p className="text-center text-slate-500">{c.missingEmpty}</p></Card>}
      <div className="space-y-4">
        {missing.data?.map((m) => (
          <Card key={m.file_id}>
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-ink" dir="auto">{m.label}</h2>
                <p className="mt-1 text-sm text-slate-600" dir="auto">{m.reason}</p>
                <p className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                  {m.folder && <Badge>{folderName(t, m.folder)}{m.period ? ` · ${m.period}` : ''}</Badge>}
                  {m.deadline && <Badge variant="warning">{fmt(c.before, { d: new Date(m.deadline).toLocaleDateString(locale) })}</Badge>}
                </p>
              </div>
              <Badge variant={m.status === 'pending' ? 'warning' : 'success'}>{m.status === 'pending' ? c.pending : c.received}</Badge>
            </div>
            {m.status === 'pending' && <SendRequested fileId={m.file_id} />}
          </Card>
        ))}
      </div>
    </section>
  )
}

export function Messages() {
  const { t, locale } = useI18n()
  const c = t.dms.client
  const msgs = useMyMessages()
  return (
    <section className="mx-auto max-w-4xl">
      <PageHeader title={c.messagesTitle} icon={MessagesSquare} />
      {msgs.data?.length === 0 && <Card><p className="text-center text-slate-500">{c.messagesEmpty}</p></Card>}
      <div className="space-y-4">
        {msgs.data?.map((m, i) => (
          <Card key={i}>
            <p className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {new Date(m.sent_at).toLocaleString(locale)}
              {m.type && <Badge>{t.types[m.type] ?? m.type}</Badge>}
              <Link to={`/dossiers/${m.file_id}`} className="ms-auto font-semibold text-brand-dark">{c.open} →</Link>
            </p>
            <Draft subject={m.subject} body={m.body} />
          </Card>
        ))}
      </div>
    </section>
  )
}

export function Tracking() {
  const { t } = useI18n()
  const wf = useMyWorkflow()
  const cal = useMyCalendar()
  return (
    <section className="space-y-5">
      <PageHeader title={t.dms.client.trackingTitle} icon={Route} />
      {wf.data && <WorkflowStepper rows={wf.data} />}
      <Card>
        <h2 className="flex items-center gap-2 font-semibold text-ink"><CalendarDays className="h-5 w-5" aria-hidden="true" /> {t.dms.calendar.title}</h2>
        <p className="mt-1 text-xs text-amber-800">⚠ {t.dms.calendar.warning}</p>
        {cal.data && <ObligationList items={cal.data} />}
      </Card>
    </section>
  )
}
