// Admin screens: user accounts and system status. The admin sees no client file and approves nothing.
import { useState } from 'react'
import {
  useAdminClients, useCreateUser, useEditUser, useMe, useResetPassword, useSetActive, useSystemStatus, useUsers,
} from '../api/queries.js'
import { Modal, inputCls, primaryBtn } from '../components/ui.jsx'
import { DICTS, LANGS, fmt, useI18n } from '../i18n/index.jsx'
import { Activity, Users as UsersIcon } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'

const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2'
const EMPTY = { username: '', password: '', role: 'client', client_id: '', locale: 'fr', full_name: '', email: '', phone: '' }

function NewUserForm() {
  const { t } = useI18n()
  const a = t.admin
  const clients = useAdminClients()
  const create = useCreateUser()
  const [form, setForm] = useState(EMPTY)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = (e) => {
    e.preventDefault()
    const body = { ...form, client_id: form.role === 'client' ? form.client_id : null,
      full_name: form.full_name || null, email: form.email || null, phone: form.phone || null }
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
      <label className="text-sm">{t.platform.fullName}
        <input value={form.full_name} onChange={set('full_name')} maxLength={150} dir="auto" className={input} />
      </label>
      <label className="text-sm">{t.platform.email}
        <input type="email" value={form.email} onChange={set('email')} maxLength={180} dir="ltr" className={input} />
      </label>
      <label className="text-sm">{t.platform.phone}
        <input value={form.phone} onChange={set('phone')} maxLength={40} dir="ltr" className={input} />
      </label>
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

function EditUser({ u, onDone }) {
  const { t } = useI18n()
  const p = t.platform
  const edit = useEditUser()
  const [v, setV] = useState({ full_name: u.full_name ?? '', email: u.email ?? '', phone: u.phone ?? '', locale: u.locale })
  const submit = (e) => {
    e.preventDefault()
    edit.mutate({ username: u.username, ...v, email: v.email || '' }, { onSuccess: onDone })
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      {[['full_name', p.fullName, 'auto'], ['email', p.email, 'ltr'], ['phone', p.phone, 'ltr']].map(([k, label, dir]) => (
        <label key={k} className="block text-sm font-medium text-slate-700">{label}
          <input value={v[k]} type={k === 'email' ? 'email' : 'text'} dir={dir} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={inputCls} />
        </label>
      ))}
      <label className="block text-sm font-medium text-slate-700">{t.admin.locale}
        <select value={v.locale} onChange={(e) => setV({ ...v, locale: e.target.value })} className={inputCls}>
          {LANGS.map((l) => <option key={l} value={l}>{DICTS[l].langName}</option>)}
        </select>
      </label>
      {edit.isError && <p role="alert" className="text-sm text-red-700">{edit.error.message}</p>}
      <button disabled={edit.isPending} className={`${primaryBtn} w-full`}>{p.save}</button>
    </form>
  )
}

function UserRow({ u, self, onEdit }) {
  const { t, locale } = useI18n()
  const a = t.admin
  const setActive = useSetActive()
  const reset = useResetPassword()
  const [pw, setPw] = useState('')
  return (
    <tr className="border-t border-slate-100 align-top">
      <td className="px-3 py-2">
        <span className="font-medium" dir="ltr">{u.username}</span> {self && <span className="text-slate-500">{a.you}</span>}
        {u.full_name && <span className="block text-slate-700">{u.full_name}</span>}
        {u.email && <span className="block text-xs text-slate-500" dir="ltr">{u.email}</span>}
        <span className="block text-xs text-slate-400">{t.platform.lastLogin} : {u.last_login_at ? new Date(u.last_login_at).toLocaleString(locale) : t.platform.never}</span>
      </td>
      <td className="px-3 py-2">{t.roles[u.role]}</td>
      <td className="px-3 py-2">{u.client_name ?? '—'}</td>
      <td className="px-3 py-2">{DICTS[u.locale]?.langName ?? u.locale}</td>
      <td className="px-3 py-2">{u.active ? `● ${a.active}` : `○ ${a.inactive}`}</td>
      <td className="space-y-2 px-3 py-2">
        <button onClick={() => onEdit(u)} className="me-2 rounded-lg border px-3 py-1 text-sm font-medium">{t.platform.editUser}</button>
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
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const shown = users.data?.filter((u) => `${u.username} ${u.full_name ?? ''} ${u.email ?? ''} ${u.client_name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <section className="space-y-5">
      <PageHeader title={a.usersTitle} icon={UsersIcon} />
      <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">🔒 {a.separation}</p>
      <NewUserForm />
      {users.isLoading && <p className="text-slate-500">{t.common.loading}</p>}
      {users.isError && <p role="alert" className="text-red-700">{t.common.error}</p>}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.platform.search} aria-label={t.platform.search}
        className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`${t.platform.editUser} · ${editing?.username ?? ''}`}>
        {editing && <EditUser key={editing.username} u={editing} onDone={() => setEditing(null)} />}
      </Modal>
      {users.data && (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full text-start text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>{a.columns.map((h) => <th key={h} className="px-3 py-2 text-start">{h}</th>)}</tr>
            </thead>
            <tbody>{shown.map((u) => <UserRow key={u.username} u={u} self={u.username === me.data?.username} onEdit={setEditing} />)}</tbody>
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
