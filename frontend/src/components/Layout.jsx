import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity, Briefcase, Building2, CalendarDays, CheckSquare, ChevronLeft, ChevronRight, FilePlus2, FileQuestion, FileText,
  FolderOpen, History, KeyRound, LayoutDashboard, LogOut, Menu, MessagesSquare, NotebookPen, Route, Settings, ShieldCheck,
  Sparkles, UserCog, Users, X,
} from 'lucide-react'
import NotificationBell from './NotificationBell.jsx'
import { useHealth, useLogout, useMyMissing, useNotes, useOutbox } from '../api/queries.js'
import { LanguageSwitcher, useI18n } from '../i18n/index.jsx'
import Copilot from './Copilot.jsx'
import { BrandLogo } from './ui.jsx'

// Links per role. The server enforces the same split: hiding a link is only for comfort.
const NAV = {
  accountant: [['/', 'board', LayoutDashboard], ['/validation', 'approvals', CheckSquare, 'outbox'],
    ['/dossiers-clients', 'clientFolders', Briefcase], ['/calendrier', 'calendar', CalendarDays],
    ['/clients', 'einvoice', Building2], ['/notes-internes', 'notes', NotebookPen, 'notes'],
    ['/nouvelle-demande', 'newRequest', FilePlus2], ['/journal', 'audit', History]],
  client: [['/', 'myFiles', FileText], ['/mes-documents', 'myDocuments', FolderOpen],
    ['/documents-demandes', 'missingDocs', FileQuestion, 'missing'], ['/messages', 'messages', MessagesSquare],
    ['/suivi', 'tracking', Route], ['/nouvelle-demande', 'newRequest', FilePlus2],
    ['/facturation-electronique', 'einvoice', ShieldCheck], ['/mon-entreprise', 'profile', Building2]],
  admin: [['/', 'overview', LayoutDashboard], ['/utilisateurs', 'users', Users], ['/entreprises', 'companies', Building2],
    ['/comptables', 'accountants', UserCog], ['/permissions', 'permissions', KeyRound], ['/parametres', 'settings', Settings],
    ['/journal', 'audit', History], ['/systeme', 'system', Activity]],
}

// One hook per counter: a role only ever calls the endpoints it is allowed to.
const pill = (n, cls) => (n ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white ${cls}`}>{n}</span> : null)
const OutboxCount = () => pill(useOutbox().data?.length, 'bg-violet-600')
const NotesCount = () => pill(useNotes().data?.length, 'bg-red-600')
const MissingCount = () => pill(useMyMissing().data?.filter((m) => m.status === 'pending').length, 'bg-amber-500')
const COUNTERS = { outbox: OutboxCount, notes: NotesCount, missing: MissingCount }
function Counter({ kind }) {
  const C = COUNTERS[kind]
  return <C />
}

function Sidebar({ me, collapsed, setCollapsed, mobile, onClose }) {
  const { t, dir } = useI18n()
  const logout = useLogout()
  const small = collapsed && !mobile
  const [Shrink, Grow] = dir === 'rtl' ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight]
  const name = me.client_name ?? me.username
  return (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className={`flex h-16 items-center border-b border-white/10 px-4 ${small ? 'justify-center' : 'justify-between'}`}>
        <BrandLogo collapsed={small} light />
        {mobile ? (
          <button onClick={onClose} aria-label={t.shell.close} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><X className="h-5 w-5" /></button>
        ) : !small && (
          <button onClick={() => setCollapsed(true)} aria-label={t.shell.collapse} title={t.shell.collapse}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><Shrink className="h-4 w-4" /></button>
        )}
      </div>
      {small && (
        <div className="flex justify-center border-b border-white/10 py-2">
          <button onClick={() => setCollapsed(false)} aria-label={t.shell.expand} title={t.shell.expand}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><Grow className="h-4 w-4" /></button>
        </div>
      )}
      {!small && <p className="px-6 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t.shell.space[me.role]}</p>}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {NAV[me.role].map(([to, key, Icon, counter]) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={mobile ? onClose : undefined} title={small ? t.nav[key] : undefined}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all ${
              isActive ? 'bg-white/15 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'} ${small ? 'justify-center px-2' : ''}`}>
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!small && <><span className="flex-1 truncate">{t.nav[key]}</span>{counter && <Counter kind={counter} />}</>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className={`flex items-center gap-2.5 rounded-xl bg-white/5 p-2.5 ${small ? 'justify-center' : ''}`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-violet-brand text-xs font-semibold uppercase ring-2 ring-white/20">
            {name.slice(0, 2)}
          </span>
          {!small && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-[11px] text-slate-300">{t.roles[me.role]}</p>
            </div>
          )}
          <button onClick={() => logout.mutate()} aria-label={t.nav.logout} title={t.nav.logout}
            className="rounded-lg p-2 text-rose-200 hover:bg-rose-500/20 hover:text-white"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  )
}

export default function Layout({ me }) {
  const { t } = useI18n()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [copilotOpen, setCopilotOpen] = useState(false)
  const staff = me.role !== 'client'
  const health = useHealth(staff)
  const local = health.data?.local_model
  return (
    <div className="flex min-h-screen bg-slate-50 text-ink">
      <aside className={`sticky top-0 hidden h-screen shrink-0 transition-all lg:block ${collapsed ? 'w-[76px]' : 'w-64'}`}>
        <Sidebar me={me} collapsed={collapsed} setCollapsed={setCollapsed} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-64"><Sidebar me={me} mobile onClose={() => setMobileOpen(false)} /></aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setMobileOpen(true)} aria-label={t.shell.menu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <p className="hidden text-sm font-medium text-ink-soft sm:block">{t.shell.space[me.role]}</p>
          <div className="ms-auto flex items-center gap-2 sm:gap-3">
            {staff && health.data && (
              <span className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium md:inline-flex ${
                local ? 'border-green-600/20 bg-green-600/10 text-green-700' : 'border-red-600/20 bg-red-600/10 text-red-700'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${local ? 'bg-green-600' : 'bg-red-600'}`} />
                {(local ? t.health.localReady : t.health.localDown).replace(/^[●○]\s*/, '')}
              </span>
            )}
            <LanguageSwitcher />
            <NotificationBell />
            <button onClick={() => setCopilotOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-navy to-violet-brand px-3.5 py-2 text-sm font-semibold text-white shadow-elevated hover:opacity-95">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> {t.copilot.title}
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1480px] flex-1 p-4 sm:p-6 lg:p-7"><Outlet /></main>
      </div>
      <Copilot role={me.role} open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  )
}
