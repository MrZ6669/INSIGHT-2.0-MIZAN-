import { NavLink, Outlet } from 'react-router-dom'
import { useHealth, useLogout } from '../api/queries.js'
import { fr } from '../i18n/fr.js'
import Copilot from './Copilot.jsx'

const link = ({ isActive }) =>
  `rounded-lg px-4 py-3 text-base font-medium ${isActive ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-200'}`

export default function Layout({ user }) {
  const logout = useLogout()
  const health = useHealth()
  const local = health.data?.local_model
  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-2 border-b border-slate-200 bg-white px-6 py-3">
        <span className="mr-6 text-xl font-bold text-teal-800">{fr.appName}</span>
        <nav className="flex gap-1">
          <NavLink to="/" end className={link}>{fr.nav.board}</NavLink>
          <NavLink to="/validation" className={link}>{fr.nav.approvals}</NavLink>
          <NavLink to="/clients" className={link}>{fr.nav.clients}</NavLink>
          <NavLink to="/notes-internes" className={link}>{fr.nav.notes}</NavLink>
          <NavLink to="/nouvelle-demande" className={link}>{fr.nav.newRequest}</NavLink>
          <NavLink to="/journal" className={link}>{fr.nav.audit}</NavLink>
        </nav>
        <span className="ml-auto text-sm text-slate-500">
          {health.data && (
            <span className="mr-4">
              {local ? '● Modèle local prêt' : '○ Modèle local indisponible'}
            </span>
          )}
          {user}
        </span>
        <button onClick={() => logout.mutate()} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
          {fr.nav.logout}
        </button>
      </header>
      <main className="mx-auto max-w-7xl p-6"><Outlet /></main>
      <Copilot />
    </div>
  )
}
