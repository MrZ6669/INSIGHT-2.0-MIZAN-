// Admin screens adapted from the ComptaFlow backend: overview, client companies, accountants and their
// clients, platform settings, and the (read-only) permission matrix. Plus the client's own company page.
import { useState } from 'react'
import { Building2, Check, KeyRound, LayoutDashboard, Lock, Minus, Pencil, Plus, Settings, UserCog, Users as UsersIcon } from 'lucide-react'
import {
  useAccountants, useAssign, useCompanies, useCreateCompany, useMyProfile, usePermissions, useSaveContact, useSaveSettings,
  useSettings, useUpdateCompany, useUsers,
} from '../api/queries.js'
import { Badge, Card, Modal, PageHeader, StatCard, inputCls, primaryBtn, secondaryBtn } from '../components/ui.jsx'
import { DICTS, LANGS, useI18n } from '../i18n/index.jsx'

const dt = (iso, locale) => (iso ? new Date(iso).toLocaleString(locale) : null)

export function AdminOverview() {
  const { t } = useI18n()
  const p = t.platform
  const users = useUsers()
  const companies = useCompanies()
  const accountants = useAccountants()
  const byRole = (r) => users.data?.filter((u) => u.role === r && u.active).length ?? '…'
  return (
    <section>
      <PageHeader title={p.overviewTitle} icon={LayoutDashboard} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={p.users} value={users.data?.length ?? '…'} icon={UsersIcon} />
        <StatCard label={p.accountants} value={byRole('accountant')} icon={UserCog} tone="violet" />
        <StatCard label={p.activeCompanies} value={companies.data?.filter((c) => c.status === 'active').length ?? '…'} icon={Building2} tone="success" />
        <StatCard label={p.unassigned} value={companies.data?.filter((c) => !c.accountants.length).length ?? '…'} icon={Building2} tone="warning" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-ink">{p.accountantsTitle}</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {accountants.data?.map((a) => (
              <li key={a.username} className="flex items-center justify-between gap-3 py-2">
                <span><span className="font-medium">{a.full_name ?? a.username}</span> <span className="text-slate-400" dir="ltr">@{a.username}</span></span>
                <span className="flex gap-2"><Badge variant="success">{a.approved} ✓</Badge><Badge>{a.clients.length} {p.companies.toLowerCase()}</Badge></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-ink">{p.companiesTitle}</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {companies.data?.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span className="font-medium">{c.display_name}</span>
                <Badge variant={c.status === 'active' ? 'success' : c.status === 'suspended' ? 'danger' : 'warning'}>{p.statuses[c.status] ?? c.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  )
}

const EMPTY_CO = { display_name: '', tax_id: '', rne_number: '', sector: 'services', regime: 'reel', city: '', contact_person: '',
  contact_email: '', contact_phone: '', status: 'active', preferred_language: 'fr', vat_registered: true }

function CompanyForm({ initial, onDone }) {
  const { t } = useI18n()
  const p = t.platform
  const f = p.fields
  const create = useCreateCompany()
  const update = useUpdateCompany()
  const m = initial ? update : create
  const [v, setV] = useState({ ...EMPTY_CO, ...Object.fromEntries(Object.entries(initial ?? {}).map(([k, x]) => [k, x ?? ''])) })
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = (e) => {
    e.preventDefault()
    const body = Object.fromEntries(Object.entries(v).filter(([k]) => k in EMPTY_CO).map(([k, x]) => [k, x === '' ? null : x]))
    m.mutate(initial ? { id: initial.id, ...body } : body, { onSuccess: onDone })
  }
  const text = (k, extra = {}) => (
    <label className="text-sm font-medium text-slate-700">{f[k]}
      <input value={v[k]} onChange={set(k)} className={inputCls} dir="auto" {...extra} />
    </label>
  )
  const select = (k, options) => (
    <label className="text-sm font-medium text-slate-700">{f[k]}
      <select value={v[k]} onChange={set(k)} className={inputCls}>
        {Object.entries(options).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
      </select>
    </label>
  )
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">{text('display_name', { required: true, minLength: 2 })}</div>
      {text('tax_id', { dir: 'ltr' })}{text('rne_number', { dir: 'ltr' })}
      {select('sector', p.sectors)}{select('regime', p.regimes)}
      {text('city')}{select('status', p.statuses)}
      {text('contact_person')}{text('contact_email', { type: 'email', dir: 'ltr' })}
      {text('contact_phone', { dir: 'ltr' })}
      {select('preferred_language', { fr: t.languages.fr, ar: t.languages.ar, en: t.languages.en, darija: t.languages.darija })}
      <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
        <input type="checkbox" checked={!!v.vat_registered} onChange={set('vat_registered')} className="h-4 w-4" /> {f.vat_registered}
      </label>
      <p className="text-xs text-slate-500 sm:col-span-2">{p.taxIdNote} {p.masked}</p>
      {m.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{m.error.message}</p>}
      <button disabled={m.isPending} className={`${primaryBtn} sm:col-span-2`}>{p.save}</button>
    </form>
  )
}

export function Companies() {
  const { t } = useI18n()
  const p = t.platform
  const companies = useCompanies()
  const [editing, setEditing] = useState(null)
  const [q, setQ] = useState('')
  const shown = companies.data?.filter((c) => `${c.display_name} ${c.city ?? ''} ${c.tax_id ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <section>
      <PageHeader title={p.companiesTitle} icon={Building2}
        actions={<button onClick={() => setEditing('new')} className={primaryBtn}><Plus className="h-4 w-4" aria-hidden="true" /> {p.newCompany}</button>} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={p.search} aria-label={p.search}
        className="mb-4 w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
      <Card padding="none" className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>{['display_name', 'tax_id', 'regime', 'city', 'contact_person', 'accountants', 'status'].map((k) => <th key={k} className="px-4 py-2.5 text-start font-medium">{p.fields[k]}</th>)}<th /></tr>
          </thead>
          <tbody>
            {shown?.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="px-4 py-2.5 font-medium text-ink">{c.display_name}</td>
                <td className="px-4 py-2.5" dir="ltr">{c.tax_id ?? '—'} {c.tax_id && !c.tax_id_format_ok && <Badge variant="warning">{p.taxIdCheck}</Badge>}</td>
                <td className="px-4 py-2.5">{p.regimes[c.regime] ?? '—'}</td>
                <td className="px-4 py-2.5">{c.city ?? '—'}</td>
                <td className="px-4 py-2.5">{c.contact_person ?? '—'}<span className="block text-xs text-slate-400" dir="ltr">{c.contact_email}</span></td>
                <td className="px-4 py-2.5">{c.accountants.length ? c.accountants.map((a) => <Badge key={a} variant="violet" className="me-1">{a}</Badge>) : <span className="text-slate-400">{p.none}</span>}</td>
                <td className="px-4 py-2.5"><Badge variant={c.status === 'active' ? 'success' : c.status === 'suspended' ? 'danger' : 'warning'}>{p.statuses[c.status] ?? c.status}</Badge></td>
                <td className="px-4 py-2.5 text-end"><button onClick={() => setEditing(c)} className={secondaryBtn}><Pencil className="h-4 w-4" aria-hidden="true" /> {p.edit}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? p.newCompany : p.edit} wide>
        {editing && <CompanyForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </section>
  )
}

function AssignForm({ accountant, companies, onDone }) {
  const { t } = useI18n()
  const assign = useAssign()
  const [ids, setIds] = useState(accountant.clients)
  const toggle = (id) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">{t.platform.assignHelp}</p>
      <ul className="max-h-80 space-y-1 overflow-y-auto">
        {companies.map((c) => (
          <li key={c.id}>
            <label className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
              <input type="checkbox" checked={ids.includes(c.id)} onChange={() => toggle(c.id)} className="h-4 w-4" />
              <span className="flex-1">{c.display_name}</span>
              {c.accountants.filter((a) => a !== accountant.username).map((a) => <Badge key={a}>{a}</Badge>)}
            </label>
          </li>
        ))}
      </ul>
      {assign.isError && <p role="alert" className="text-sm text-red-700">{assign.error.message}</p>}
      <button disabled={assign.isPending} onClick={() => assign.mutate({ username: accountant.username, client_ids: ids }, { onSuccess: onDone })}
        className={`${primaryBtn} w-full`}>{t.platform.save}</button>
    </div>
  )
}

export function Accountants() {
  const { t, locale } = useI18n()
  const p = t.platform
  const accountants = useAccountants()
  const companies = useCompanies()
  const [assigning, setAssigning] = useState(null)
  const name = (id) => companies.data?.find((c) => c.id === id)?.display_name ?? id
  return (
    <section>
      <PageHeader title={p.accountantsTitle} subtitle={p.assignHelp} icon={UserCog} />
      <div className="grid gap-4 lg:grid-cols-2">
        {accountants.data?.map((a) => (
          <Card key={a.username}>
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-brand to-violet-brand text-sm font-semibold uppercase text-white">
                {(a.full_name ?? a.username).slice(0, 2)}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-ink">{a.full_name ?? a.username}</h2>
                <p className="text-xs text-slate-500" dir="ltr">@{a.username}{a.email ? ` · ${a.email}` : ''}</p>
                <p className="text-xs text-slate-500">{p.lastLogin} : {dt(a.last_login_at, locale) ?? p.never}</p>
              </div>
              {!a.active && <Badge variant="danger">{t.admin.inactive}</Badge>}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-green-600/10 p-3"><p className="text-xs text-green-800">{p.approved}</p><p className="text-2xl font-semibold tabular-nums text-green-800">{a.approved}</p></div>
              <div className="rounded-xl bg-violet-600/10 p-3"><p className="text-xs text-violet-800">{p.pending}</p><p className="text-2xl font-semibold tabular-nums text-violet-800">{a.pending_firm}</p></div>
            </div>
            <p className="mt-4 text-sm font-medium text-slate-700">{p.clients}</p>
            <p className="mt-1 flex flex-wrap gap-1.5">{a.clients.length ? a.clients.map((c) => <Badge key={c} variant="primary">{name(c)}</Badge>) : <span className="text-sm text-slate-400">{p.none}</span>}</p>
            <button onClick={() => setAssigning(a)} className={`${secondaryBtn} mt-4`}>{p.assign}</button>
          </Card>
        ))}
      </div>
      <Modal open={!!assigning} onClose={() => setAssigning(null)} title={`${p.assign} · ${assigning?.username ?? ''}`}>
        {assigning && companies.data && <AssignForm accountant={assigning} companies={companies.data} onDone={() => setAssigning(null)} />}
      </Modal>
    </section>
  )
}

export function PlatformSettings() {
  const { t } = useI18n()
  const p = t.platform
  const s = useSettings()
  const save = useSaveSettings()
  const [draft, setDraft] = useState(null)
  if (!s.data) return <p className="text-slate-500">{t.common.loading}</p>
  const v = draft ?? s.data
  const set = (k, val) => setDraft({ ...v, [k]: val })
  const submit = (e) => {
    e.preventDefault()
    const { locked: _locked, ...body } = v
    save.mutate(body, { onSuccess: () => setDraft(null) })
  }
  const toggle = (k) => (
    <label className="flex items-center justify-between gap-4 py-3">
      <span className="text-sm text-slate-700">{p.settings[k]}</span>
      <input type="checkbox" checked={!!v[k]} onChange={(e) => set(k, e.target.checked)} className="h-5 w-5" />
    </label>
  )
  return (
    <section className="max-w-3xl">
      <PageHeader title={p.settingsTitle} icon={Settings} />
      <form onSubmit={submit} className="space-y-5">
        <Card className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">{p.settings.platform_name}
            <input value={v.platform_name} onChange={(e) => set('platform_name', e.target.value)} className={inputCls} /></label>
          <label className="text-sm font-medium text-slate-700">{p.settings.support_email}
            <input type="email" value={v.support_email} onChange={(e) => set('support_email', e.target.value)} className={inputCls} dir="ltr" /></label>
          <label className="text-sm font-medium text-slate-700">{p.settings.default_language}
            <select value={v.default_language} onChange={(e) => set('default_language', e.target.value)} className={inputCls}>
              {LANGS.map((l) => <option key={l} value={l}>{DICTS[l].langName}</option>)}
            </select></label>
        </Card>
        <Card className="divide-y divide-slate-100 py-1">{toggle('allow_client_self_upload')}{toggle('notify_critical_alerts')}</Card>
        <Card className="space-y-2 border-violet-600/20 bg-violet-50/40">
          <p className="flex items-center gap-2 font-semibold text-violet-900"><Lock className="h-4 w-4" aria-hidden="true" /> {p.locked}</p>
          {Object.entries(v.locked).map(([k, val]) => (
            <p key={k} className="flex items-center justify-between gap-4 text-sm text-slate-700">
              {p.settings[k]} <Badge variant={val ? 'success' : 'neutral'}>{val ? '✓' : '✕'}</Badge>
            </p>
          ))}
          <p className="text-xs text-slate-500">{p.lockedHelp}</p>
        </Card>
        {save.isError && <p role="alert" className="text-sm text-red-700">{save.error.message}</p>}
        {save.isSuccess && !draft && <p role="status" className="text-sm text-green-800">✓ {p.saved}</p>}
        <button disabled={save.isPending || !draft} className={primaryBtn}>{p.save}</button>
      </form>
    </section>
  )
}

export function Permissions() {
  const { t } = useI18n()
  const p = t.platform
  const perms = usePermissions()
  const cell = (v) => (v === true ? <Check className="mx-auto h-4 w-4 text-green-700" aria-label="✓" />
    : v === 'own' ? <Badge variant="primary">{p.own}</Badge> : <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="—" />)
  return (
    <section>
      <PageHeader title={p.permissionsTitle} subtitle={p.permissionsHelp} icon={KeyRound} />
      <Card padding="none" className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr><th className="px-4 py-2.5 text-start font-medium" />{['accountant', 'admin', 'client'].map((r) => <th key={r} className="px-4 py-2.5 font-medium">{t.roles[r]}</th>)}</tr>
          </thead>
          <tbody>
            {perms.data && Object.entries(perms.data).map(([k, roles]) => (
              <tr key={k} className={`border-t border-slate-100 ${k === 'agent_or_copilot_approve' ? 'bg-red-50/50' : ''}`}>
                <td className="px-4 py-2.5 font-medium text-ink">{p.perms[k] ?? k}</td>
                {['accountant', 'admin', 'client'].map((r) => <td key={r} className="px-4 py-2.5 text-center">{cell(roles[r])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}

export function MyCompany() {
  const { t } = useI18n()
  const p = t.platform
  const f = p.fields
  const profile = useMyProfile()
  const save = useSaveContact()
  const [draft, setDraft] = useState(null)
  if (!profile.data) return <p className="text-slate-500">{t.common.loading}</p>
  const c = profile.data
  const v = draft ?? { contact_person: c.contact_person ?? '', contact_email: c.contact_email ?? '', contact_phone: c.contact_phone ?? '' }
  const row = (k, val) => <div className="flex justify-between gap-4 py-2.5"><dt className="text-slate-500">{f[k]}</dt><dd className="font-medium text-ink">{val ?? '—'}</dd></div>
  return (
    <section className="max-w-3xl">
      <PageHeader title={c.display_name} subtitle={p.profileHelp} icon={Building2} />
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <dl className="divide-y divide-slate-100 text-sm">
            {row('tax_id', c.tax_id && <span dir="ltr">{c.tax_id}</span>)}{row('rne_number', c.rne_number)}
            {row('regime', p.regimes[c.regime])}{row('sector', p.sectors[c.sector])}{row('city', c.city)}
            {row('status', p.statuses[c.status])}
          </dl>
        </Card>
        <Card>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(v, { onSuccess: () => setDraft(null) }) }}>
            {['contact_person', 'contact_email', 'contact_phone'].map((k) => (
              <label key={k} className="block text-sm font-medium text-slate-700">{f[k]}
                <input value={v[k]} type={k === 'contact_email' ? 'email' : 'text'} dir={k === 'contact_person' ? 'auto' : 'ltr'}
                  onChange={(e) => setDraft({ ...v, [k]: e.target.value })} className={inputCls} />
              </label>
            ))}
            {save.isError && <p role="alert" className="text-sm text-red-700">{save.error.message}</p>}
            {save.isSuccess && !draft && <p role="status" className="text-sm text-green-800">✓ {p.saved}</p>}
            <button disabled={save.isPending || !draft} className={`${primaryBtn} w-full`}>{p.save}</button>
          </form>
        </Card>
      </div>
    </section>
  )
}
