import { NavLink, Outlet } from 'react-router-dom'
import { useHealth, useLogout } from '../api/queries.js'
import { LanguageSwitcher, useI18n } from '../i18n/index.jsx'
import Copilot from './Copilot.jsx'

const link = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium md:px-4 md:text-base ${isActive ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-200'}`

const NAV = {
  accountant: [['/', 'board'], ['/validation', 'approvals'], ['/clients', 'clients'], ['/notes-internes', 'notes'],
    ['/nouvelle-demande', 'newRequest'], ['/journal', 'audit']],
  client: [['/', 'myFiles'], ['/nouvelle-demande', 'newRequest'], ['/facturation-electronique', 'einvoice']],
  admin: [['/', 'users'], ['/journal', 'audit'], ['/systeme', 'system']],
}

export default function Layout({ me }) {
  const { t } = useI18n()
  const logout = useLogout()
  const staff = me.role !== 'client'
  const health = useHealth(staff)
  const local = health.data?.local_model
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 md:px-6">
        <span className="me-4 text-xl font-bold text-teal-800">{t.appName}</span>
        <nav className="flex flex-wrap gap-1">
          {NAV[me.role].map(([to, key]) => <NavLink key={to} to={to} end={to === '/'} className={link}>{t.nav[key]}</NavLink>)}
        </nav>
        <div className="ms-auto flex flex-wrap items-center gap-3 text-sm text-slate-500">
          {staff && health.data && <span>{local ? t.health.localReady : t.health.localDown}</span>}
          <span>
            <span className="font-medium text-slate-700">{me.client_name ?? me.username}</span>
            {' · '}{t.roles[me.role]}
          </span>
          <LanguageSwitcher />
          <button onClick={() => logout.mutate()} className="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100">
            {t.nav.logout}
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 md:p-6"><Outlet /></main>
      <Copilot role={me.role} />
    </div>
  )
}
