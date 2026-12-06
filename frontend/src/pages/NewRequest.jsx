import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { useClients, useCreateRequest } from '../api/queries.js'
import { fmt, useI18n } from '../i18n/index.jsx'
import { FilePlus2 } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'

export default function NewRequest() {
  const { t: all } = useI18n()
  const t = all.newRequest
  const clients = useClients()
  const create = useCreateRequest()
  const [files, setFiles] = useState([])
  const [inputKey, setInputKey] = useState(0)
  const { register, handleSubmit, reset } = useForm({ defaultValues: { client_id: '', channel: 'form', text: '' } })
  const onSubmit = (v) =>
    create.mutate({ ...v, files }, {
      onSuccess: () => { reset(); setFiles([]); setInputKey((k) => k + 1) },
    })

  return (
    <section className="max-w-2xl">
      <PageHeader title={t.title} icon={FilePlus2} />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <label className="block">
          <span className="text-sm text-slate-600">{t.client}</span>
          <select {...register('client_id')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="">{t.noClient}</option>
            {clients.data?.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-slate-600">{t.channel}</span>
          <select {...register('channel')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            {Object.entries(t.channels).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-slate-600">{t.text}</span>
          <textarea {...register('text', { required: true })} rows={6} dir="auto"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-600">{t.files}</span>
          <input key={inputKey} type="file" multiple accept=".pdf,.xml,.jpg,.jpeg,.png"
            onChange={(e) => setFiles([...e.target.files])} className="mt-1 block" />
          {files.length > 0 && <span className="text-sm text-slate-500">{fmt(all.common.files, { n: files.length })}</span>}
        </label>
        {create.isError && <p role="alert" className="text-sm text-red-700">{create.error.message}</p>}
        {create.isSuccess && (
          <p className="text-sm text-green-800">✓ {t.sent} <Link to={`/dossiers/${create.data.file_id}`} className="underline">{t.open}</Link></p>
        )}
        <button disabled={create.isPending}
          className="rounded-xl bg-navy shadow-card px-6 py-3 font-semibold text-white disabled:opacity-50">
          {t.submit}
        </button>
      </form>
    </section>
  )
}
