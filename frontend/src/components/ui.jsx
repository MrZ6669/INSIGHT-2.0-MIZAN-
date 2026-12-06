// Small building blocks of the design system: cards, badges, page headers, figures.
export function Card({ children, className = '', padding = 'md', ...rest }) {
  const pad = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' }[padding]
  return (
    <div className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${pad} ${className}`} {...rest}>
      {children}
    </div>
  )
}

const BADGE = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200/80',
  primary: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  violet: 'bg-violet-600/10 text-violet-700 border-violet-600/20',
  success: 'bg-green-600/10 text-green-700 border-green-600/20',
  warning: 'bg-amber-500/10 text-amber-700 border-amber-500/25',
  danger: 'bg-red-600/10 text-red-700 border-red-600/20',
}

export function Badge({ variant = 'neutral', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE[variant]} ${className}`}>
      {children}
    </span>
  )
}

export function PageHeader({ title, subtitle, icon: Icon, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-white shadow-elevated">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

const TONE = {
  primary: 'bg-blue-500/10 text-blue-700', violet: 'bg-violet-600/10 text-violet-700',
  success: 'bg-green-600/10 text-green-700', warning: 'bg-amber-500/10 text-amber-700',
  danger: 'bg-red-600/10 text-red-700', neutral: 'bg-slate-100 text-slate-700',
}

export function StatCard({ label, value, icon: Icon, tone = 'primary', hint }) {
  return (
    <Card className="animate-in">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-ink-soft">{label}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-ink">{value}</p>
        </div>
        {Icon && (
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONE[tone]}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
      {hint && <p className="mt-3 text-xs text-ink-soft">{hint}</p>}
    </Card>
  )
}

export function BrandLogo({ collapsed = false, light = false, size = 'md' }) {
  const icon = { lg: 'h-10 w-10', sm: 'h-7 w-7', md: 'h-8 w-8' }[size]
  const text = { lg: 'text-xl', sm: 'text-sm', md: 'text-[15px]' }[size]
  return (
    <div className="flex select-none items-center gap-2.5" dir="ltr">
      <svg viewBox="0 0 40 40" fill="none" className={`${icon} shrink-0`} aria-hidden="true">
        <rect width="40" height="40" rx="10" fill={light ? '#FFFFFF' : '#172554'} fillOpacity={light ? 0.14 : 1} />
        <path d="M20 9v22M11 31h18M11 14h18" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M11 14l-3.5 8h7L11 14zM29 14l-3.5 8h7L29 14z" stroke="#93C5FD" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="20" cy="9.5" r="2.3" fill="#7C3AED" stroke="#FFFFFF" strokeWidth="1.2" />
      </svg>
      {!collapsed && (
        <span className={`font-semibold tracking-tight ${text} ${light ? 'text-white' : 'text-ink'}`}>
          MIZAN <span className={light ? 'text-blue-300' : 'text-brand'}>AI</span>
        </span>
      )}
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:p-8" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={`animate-in w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} rounded-2xl border border-slate-200 bg-white shadow-elevated`}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="×" className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100">✕</button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export const inputCls = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'
export const primaryBtn = 'inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 font-semibold text-white shadow-card hover:bg-blue-950 disabled:opacity-40'
export const secondaryBtn = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-semibold text-ink shadow-card hover:border-brand/50 disabled:opacity-40'
