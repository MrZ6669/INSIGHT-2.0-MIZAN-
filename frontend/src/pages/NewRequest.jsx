import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { useClients, useCreateRequest } from '../api/queries.js'
import { fr } from '../i18n/fr.js'

const t = fr.newRequest

export default function NewRequest() {
  const clients = useClients()
  const create = useCreateRequest()
  const { register, handleSubmit, reset } = useForm({ defaultValues: { client_id: '', channel: 'form', text: '' } })
  const onSubmit = (v) =>
    create.mutate({ ...v, client_id: v.client_id || null }, { onSuccess: () => reset() })

  return (
    <section className="max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold">{t.title}</h1>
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
        {create.isError && <p role="alert" className="text-sm text-red-700">{create.error.message}</p>}
        {create.isSuccess && (
          <p className="text-sm text-green-800">✓ {t.sent} <Link to="/" className="underline">{t.open}</Link></p>
        )}
        <button disabled={create.isPending}
          className="rounded-lg bg-teal-700 px-6 py-3 font-semibold text-white disabled:opacity-50">
          {t.submit}
        </button>
      </form>
    </section>
  )
}
