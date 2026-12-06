import { useForm } from 'react-hook-form'
import { CheckCircle2, Lock, ShieldCheck, Sparkles, User } from 'lucide-react'
import { useLogin } from '../api/queries.js'
import { BrandLogo } from '../components/ui.jsx'
import { LanguageSwitcher, useI18n } from '../i18n/index.jsx'

const field = 'w-full rounded-xl border border-slate-300 bg-white py-2.5 pe-3 ps-10 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

export default function Login() {
  const { t } = useI18n()
  const { register, handleSubmit } = useForm({ defaultValues: { username: '', password: '' } })
  const login = useLogin()
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #FFFFFF 1px, transparent 0)', backgroundSize: '28px 28px' }} />
        <div className="relative flex items-center justify-between gap-4">
          <BrandLogo light size="lg" />
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">{t.hero.badge}</span>
        </div>
        <div className="relative my-auto max-w-xl space-y-8 py-10">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/40 bg-brand/15 px-3 py-1 text-xs font-medium text-blue-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {t.copilot.title} · fr · ع · en
            </span>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">{t.hero.title}</h1>
            <p className="leading-relaxed text-slate-300">{t.hero.subtitle}</p>
          </div>
          <ul className="space-y-3">
            {t.hero.points.map((p) => (
              <li key={p} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-3 text-sm text-slate-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-400" aria-hidden="true" /> {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-400">{t.portal.privacy}</p>
      </div>

      <div className="flex flex-col items-center justify-center gap-6 p-6 lg:col-span-6 xl:col-span-5">
        <div className="flex w-full max-w-sm items-center justify-between lg:justify-end">
          <span className="lg:hidden"><BrandLogo /></span>
          <LanguageSwitcher />
        </div>
        <form onSubmit={handleSubmit((v) => login.mutate(v))} className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-elevated">
          <div>
            <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-white"><ShieldCheck className="h-5 w-5" aria-hidden="true" /></span>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.login.title}</h1>
            <p className="mt-1 text-sm text-ink-soft">{t.login.subtitle}</p>
          </div>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t.login.username}</span>
            <span className="relative mt-1 block" dir="ltr">
              <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input {...register('username', { required: true })} autoComplete="username" className={field} />
            </span>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t.login.password}</span>
            <span className="relative mt-1 block" dir="ltr">
              <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input type="password" {...register('password', { required: true })} autoComplete="current-password" className={field} />
            </span>
          </label>
          {login.isError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{login.error.message}</p>}
          <button disabled={login.isPending}
            className="w-full rounded-xl bg-navy py-3 font-semibold text-white shadow-elevated hover:bg-blue-950 disabled:opacity-50">
            {t.login.submit}
          </button>
        </form>
      </div>
    </div>
  )
}
