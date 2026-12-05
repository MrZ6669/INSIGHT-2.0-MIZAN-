import { useForm } from 'react-hook-form'
import { useLogin } from '../api/queries.js'
import { LanguageSwitcher, useI18n } from '../i18n/index.jsx'

export default function Login() {
  const { t } = useI18n()
  const { register, handleSubmit } = useForm({ defaultValues: { username: '', password: '' } })
  const login = useLogin()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      <LanguageSwitcher />
      <form onSubmit={handleSubmit((v) => login.mutate(v))}
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow">
        <div>
          <h1 className="text-2xl font-bold text-teal-800">{t.appName} · {t.login.title}</h1>
          <p className="text-sm text-slate-500">{t.login.subtitle}</p>
        </div>
        <label className="block">
          <span className="text-sm text-slate-600">{t.login.username}</span>
          <input {...register('username', { required: true })} autoComplete="username" dir="ltr"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-600">{t.login.password}</span>
          <input type="password" {...register('password', { required: true })} autoComplete="current-password" dir="ltr"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        {login.isError && <p role="alert" className="text-sm text-red-700">{login.error.message}</p>}
        <button disabled={login.isPending}
          className="w-full rounded-lg bg-teal-700 py-3 font-semibold text-white disabled:opacity-50">
          {t.login.submit}
        </button>
      </form>
    </div>
  )
}
