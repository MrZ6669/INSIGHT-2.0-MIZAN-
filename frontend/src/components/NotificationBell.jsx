// In-app notifications for every role. The server stores a kind + parameters; the text is translated here.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell } from 'lucide-react'
import { useNotifications, useReadNotifications } from '../api/queries.js'
import { fmt, useI18n } from '../i18n/index.jsx'

export function notificationText(t, n) {
  const p = { ...n.params, client: n.params.client ?? t.common.unknownClient }
  return fmt(t.notif.kinds[n.kind] ?? n.kind, p)
}

export default function NotificationBell() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const list = useNotifications()
  const read = useReadNotifications()
  const [open, setOpen] = useState(false)
  const unread = list.data?.unread ?? 0
  const go = (n) => {
    if (!n.read) read.mutate([n.id])
    setOpen(false)
    navigate(n.route)
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label={`${t.notif.open} (${unread})`} aria-expanded={open}
        className="relative rounded-xl border border-slate-300 bg-white p-2 text-slate-600 shadow-card hover:border-brand/50">
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="animate-in absolute end-0 z-40 mt-2 w-[22rem] max-w-[90vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="font-semibold text-ink">{t.notif.title}</h2>
              {unread > 0 && <button onClick={() => read.mutate(null)} className="text-xs font-semibold text-brand-dark">{t.notif.markAll}</button>}
            </div>
            <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
              {list.data?.items.length === 0 && <li className="p-6 text-center text-sm text-slate-500">{t.notif.empty}</li>}
              {list.data?.items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => go(n)} className={`flex w-full gap-3 px-4 py-3 text-start hover:bg-slate-50 ${n.read ? '' : 'bg-blue-50/50'}`}>
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : n.severity === 'critical' ? 'bg-red-600' : 'bg-brand'}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`flex items-start gap-1.5 text-sm ${n.read ? 'text-slate-600' : 'font-medium text-ink'}`} dir="auto">
                        {n.severity === 'critical' && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />}
                        {notificationText(t, n)}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-400">{new Date(n.created_at).toLocaleString(locale)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
