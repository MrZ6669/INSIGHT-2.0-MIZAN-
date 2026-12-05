import { useForm } from 'react-hook-form'
import { useLogin } from '../api/queries.js'
import { fr } from '../i18n/fr.js'

export default function Login() {
  const { register, handleSubmit } = useForm({ defaultValues: { username: 'comptable', password: '' } })
  const login = useLogin()
  return (
    <div className="flex min-h-screen items-center justify-center">
      <form onSubmit={handleSubmit((v) => login.mutate(v))}
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow">
        <h1 className="text-2xl font-bold text-teal-800">{fr.appName} · {fr.login.title}</h1>
        <label className="block">
          <span className="text-sm text-slate-600">{fr.login.username}</span>
          <input {...register('username', { required: true })} autoComplete="username"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-600">{fr.login.password}</span>
          <input type="password" {...register('password', { required: true })} autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        {login.isError && <p role="alert" className="text-sm text-red-700">{login.error.message}</p>}
        <button disabled={login.isPending}
          className="w-full rounded-lg bg-teal-700 py-3 font-semibold text-white disabled:opacity-50">
          {fr.login.submit}
        </button>
      </form>
    </div>
  )
}
