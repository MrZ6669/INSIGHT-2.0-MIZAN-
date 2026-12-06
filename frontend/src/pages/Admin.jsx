// Admin screens: user accounts and system status. The admin sees no client file and approves nothing.
import { useState } from 'react'
import {
  useAdminClients, useCreateUser, useMe, useResetPassword, useSetActive, useSystemStatus, useUsers,
} from '../api/queries.js'
import { DICTS, LANGS, fmt, useI18n } from '../i18n/index.jsx'
import { Activity, Users as UsersIcon } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'

const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2'
const EMPTY = { username: '', password: '', role: 'client', client_id: '', locale: 'fr' }

function NewUserForm() {
  const { t } = useI18n()
  const a = t.admin
  const clients = useAdminClients()
  const create = useCreateUser()
  const [form, setForm] = useState(EMPTY)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = (e) => {
    e.preventDefault()
    const body = { ...form, client_id: form.role === 'client' ? form.client_id : null }
    create.mutate(body, { onSuccess: () => setForm(EMPTY) })
  }
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-3">
      <h2 className="font-semibold md:col-span-3">{a.newUser}</h2>
      <label className="text-sm">{a.username}
        <input value={form.username} onChange={set('username')} required pattern="[a-z0-9._\-]{3,64}" dir="ltr" className={input} />
      </label>
      <label className="text-sm">{a.password}
        <input type="password" value={form.password} onChange={set('password')} required minLength={10} dir="ltr"
          autoComplete="new-password" className={input} />
      </label>
      <label className="text-sm">{a.role}
        <select value={form.role} onChange={set('role')} className={input}>
          {['client', 'accountant', 'admin'].map((r) => <option key={r} value={r}>{t.roles[r]}</option>)}
        </select>
      </label>
      {form.role === 'client' && (
        <label className="text-sm">{a.client}
          <select value={form.client_id} onChange={set('client_id')} required className={input}>
            <option value="">{a.choose}</option>
            {clients.data?.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
          </select>
        </label>
      )}
      <label className="text-sm">{a.locale}
        <select value={form.locale} onChange={set('locale')} className={input}>
          {LANGS.map((l) => <option key={l} value={l}>{DICTS[l].langName}</option>)}
        </select>
      </label>
      <div className="flex items-end gap-3 md:col-span-3">
        <button disabled={create.isPending} className="rounded-xl bg-navy shadow-card px-5 py-2 font-semibold text-white disabled:opacity-40">
          {a.create}
        </button>
        {create.isSuccess && <span className="text-sm text-green-800">✓ {a.created}</span>}
        {create.isError && <span role="alert" className="text-sm text-red-700">{create.error.message}</span>}
      </div>
    </form>
  )
}

function UserRow({ u, self }) {
  const { t } = useI18n()
  const a = t.admin
  const setActive = useSetActive()
  const reset = useResetPassword()
  const [pw, setPw] = useState('')
  return (
    <tr className="border-t border-slate-100 align-top">
      <td className="px-3 py-2 font-medium" dir="ltr">{u.username} {self && <span className="text-slate-500">{a.you}</span>}</td>
      <td className="px-3 py-2">{t.roles[u.role]}</td>
      <td className="px-3 py-2">{u.client_name ?? '—'}</td>
      <td className="px-3 py-2">{DICTS[u.locale]?.langName ?? u.locale}</td>
      <td className="px-3 py-2">{u.active ? `● ${a.active}` : `○ ${a.inactive}`}</td>
      <td className="space-y-2 px-3 py-2">
        {!self && (
          <button onClick={() => setActive.mutate({ username: u.username, active: !u.active })} disabled={setActive.isPending}
            className={`rounded-lg px-3 py-1 text-sm font-medium ${u.active ? 'border border-red-700 text-red-700' : 'bg-navy text-white'}`}>
            {u.active ? a.deactivate : a.activate}
          </button>
        )}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); reset.mutate({ username: u.username, password: pw }, { onSuccess: () => setPw('') }) }}>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={10} required dir="ltr"
            placeholder={a.resetPassword} aria-label={`${a.resetPassword} ${u.username}`} autoComplete="new-password"
            className="w-40 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
          <button disabled={reset.isPending} className="rounded-lg border px-2 py-1 text-sm">{a.setPassword}</button>
        </form>
        {reset.isSuccess && <p className="text-xs text-green-800">✓ {a.passwordDone}</p>}
        {(setActive.isError || reset.isError) && <p role="alert" className="text-xs text-red-700">{(setActive.error || reset.error).message}</p>}
      </td>
    </tr>
  )
}

export function Users() {
  const { t } = useI18n()
  const a = t.admin
  const me = useMe()
  const users = useUsers()
  return (
    <section className="space-y-5">
      <PageHeader title={a.usersTitle} icon={UsersIcon} />
      <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">🔒 {a.separation}</p>
      <NewUserForm />
      {users.isLoading && <p className="text-slate-500">{t.common.loading}</p>}
      {users.isError && <p role="alert" className="text-red-700">{t.common.error}</p>}
      {users.data && (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full text-start text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>{a.columns.map((h) => <th key={h} className="px-3 py-2 text-start">{h}</th>)}</tr>
            </thead>
            <tbody>{users.data.map((u) => <UserRow key={u.username} u={u} self={u.username === me.data?.username} />)}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function SystemStatus() {
  const { t } = useI18n()
  const a = t.admin
  const s = useSystemStatus()
  if (s.isLoading) return <p className="text-slate-500">{t.common.loading}</p>
  if (s.isError) return <p role="alert" className="text-red-700">{t.common.error}</p>
  const d = s.data
  const ok = (v) => (v ? <span className="text-green-800">● {a.ok}</span> : <span className="font-semibold text-red-700">○ {a.down}</span>)
  const rows = [
    [a.db, ok(d.db)], [a.gateway, ok(d.gateway)],
    [a.localModel, <span key="l">{ok(d.local_model)} <span dir="ltr" className="text-slate-500">({d.local_model_name})</span></span>],
    [a.cloudModel, d.cloud_configured ? <span dir="ltr">{d.cloud_model}</span> : a.notConfigured],
    [a.llmMode, <span key="m" dir="ltr" className="font-mono">{d.llm_mode}</span>],
    [a.cloudPause, d.cloud_pause_s ? fmt(a.seconds, { n: d.cloud_pause_s }) : a.none],
  ]
  return (
    <section className="max-w-xl space-y-4">
      <PageHeader title={a.statusTitle} icon={Activity} />
      <dl className="divide-y rounded-2xl bg-white shadow-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-4 py-3"><dt className="text-slate-600">{k}</dt><dd>{v}</dd></div>)}
      </dl>
    </section>
  )
}
