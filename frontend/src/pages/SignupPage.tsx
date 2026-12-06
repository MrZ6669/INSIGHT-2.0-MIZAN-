import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { getHomeRouteForRole } from '../utils/auth';
import {
  companyNameError,
  emailError,
  formatPhoneInput,
  passwordError,
  passwordStrength,
  personNameError,
  phoneError,
  usernameError,
} from '../utils/validation';

/** Self sign-up for a client company. The server checks every field again, creates the account INACTIVE and
 *  an admin approves it: a public form never gives access by itself. */
type Fields = 'fullName' | 'email' | 'phone' | 'company' | 'city' | 'username' | 'password' | 'confirm' | 'consent';

const input =
  'w-full rounded-xl border bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 transition-all';

export const SignupPage: React.FC = () => {
  const { language, currentUser, isAuthenticated } = useApp();
  const [v, setV] = useState({
    fullName: '',
    email: '',
    phone: '+216 ',
    company: '',
    city: '',
    username: '',
    password: '',
    confirm: '',
  });
  const [consent, setConsent] = useState(false);
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [serverError, setServerError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  if (isAuthenticated && currentUser) return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;
    if (k === 'phone') value = formatPhoneInput(value);
    if (k === 'username') value = value.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    setV((p) => ({ ...p, [k]: value }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: '' }));
  };

  const validate = () => {
    const e: Partial<Record<Fields, string>> = {
      fullName: personNameError(v.fullName),
      email: emailError(v.email),
      phone: phoneError(v.phone),
      company: companyNameError(v.company),
      city: v.city.length > 120 ? '120 caractères maximum' : '',
      username: usernameError(v.username),
      password: passwordError(v.password, v.username),
      confirm: v.confirm !== v.password ? 'Les deux mots de passe ne correspondent pas' : '',
      consent: consent ? '' : 'Veuillez accepter le traitement de vos données',
    };
    setErrors(e);
    return !Object.values(e).some(Boolean);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;
    setSending(true);
    try {
      await api('/auth/signup', {
        method: 'POST',
        body: {
          full_name: v.fullName.trim(),
          email: v.email.trim(),
          phone: v.phone,
          company_name: v.company.trim(),
          city: v.city.trim() || null,
          username: v.username.trim(),
          password: v.password,
          locale: language,
        },
      });
      setDone(v.username.trim());
    } catch (err) {
      setServerError((err as Error).message || 'Inscription impossible');
    } finally {
      setSending(false);
    }
  };

  const err = (k: Fields) =>
    errors[k] ? <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{errors[k]}</p> : null;
  const border = (k: Fields) => (errors[k] ? 'border-[#DC2626]/60' : 'border-slate-200 focus:border-[#3B82F6]');
  const strength = passwordStrength(v.password);

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo size="sm" />
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Se connecter
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {done ? (
            <div className="py-6 text-center" role="status">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A34A]" />
              <h1 className="mt-3 text-xl font-semibold text-[#0F172A]">Inscription reçue</h1>
              <p className="mt-2 text-sm text-[#64748B]">
                Votre compte <strong className="font-mono text-[#0F172A]">{done}</strong> sera activé après validation par
                le cabinet. Vous pourrez alors vous connecter avec votre identifiant et votre mot de passe.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
              >
                Retour à la connexion
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-start gap-3">
                <span className="rounded-xl bg-[#172554]/10 p-2 text-[#172554]">
                  <UserPlus className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">Créer un compte client</h1>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Pour une entreprise qui confie sa comptabilité au cabinet. Le compte est activé après validation.
                  </p>
                </div>
              </div>

              <form onSubmit={submit} noValidate className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Nom complet</label>
                    <input value={v.fullName} onChange={set('fullName')} maxLength={150} autoComplete="name"
                      placeholder="Prénom Nom" aria-invalid={Boolean(errors.fullName)} className={`${input} ${border('fullName')}`} />
                    {err('fullName')}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">E-mail professionnel</label>
                    <input type="email" value={v.email} onChange={set('email')} maxLength={180} autoComplete="email"
                      placeholder="nom@entreprise.tn" aria-invalid={Boolean(errors.email)} className={`${input} ${border('email')}`} />
                    {err('email')}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Téléphone</label>
                    <input type="tel" inputMode="numeric" value={v.phone} onChange={set('phone')} autoComplete="tel"
                      placeholder="+216 XX XXX XXX" aria-invalid={Boolean(errors.phone)} className={`${input} ${border('phone')}`} />
                    {err('phone') ?? <p className="mt-1 text-[11px] text-[#64748B]">+216 suivi de 8 chiffres</p>}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Ville (optionnel)</label>
                    <input value={v.city} onChange={set('city')} maxLength={120} autoComplete="address-level2"
                      placeholder="Tunis" className={`${input} ${border('city')}`} />
                    {err('city')}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Raison sociale de l’entreprise</label>
                    <input value={v.company} onChange={set('company')} maxLength={255} autoComplete="organization"
                      placeholder="Ex : Société Exemple SARL" aria-invalid={Boolean(errors.company)} className={`${input} ${border('company')}`} />
                    {err('company')}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Identifiant de connexion</label>
                    <input value={v.username} onChange={set('username')} maxLength={64} autoComplete="username"
                      placeholder="prenom.nom" aria-invalid={Boolean(errors.username)} className={`${input} ${border('username')}`} />
                    {err('username')}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Mot de passe</label>
                    <div className="relative">
                      <input type={show ? 'text' : 'password'} value={v.password} onChange={set('password')} maxLength={128}
                        autoComplete="new-password" aria-invalid={Boolean(errors.password)} className={`${input} pe-10 ${border('password')}`} />
                      <button type="button" onClick={() => setShow((s) => !s)} aria-label="Afficher le mot de passe"
                        className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {v.password && (
                      <div className="mt-1.5 flex gap-1" aria-hidden>
                        {[0, 1, 2, 3].map((i) => (
                          <span key={i} className={`h-1 flex-1 rounded-full ${
                            i < strength ? (strength >= 3 ? 'bg-[#16A34A]' : 'bg-amber-400') : 'bg-slate-200'}`} />
                        ))}
                      </div>
                    )}
                    {err('password')}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Confirmer le mot de passe</label>
                    <input type={show ? 'text' : 'password'} value={v.confirm} onChange={set('confirm')} maxLength={128}
                      autoComplete="new-password" aria-invalid={Boolean(errors.confirm)} className={`${input} ${border('confirm')}`} />
                    {err('confirm')}
                  </div>
                </div>

                <label className="flex items-start gap-2 text-xs text-[#64748B]">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#172554]" />
                  <span>
                    J’accepte que le cabinet traite ces informations pour ouvrir mon espace client. Elles ne sont jamais
                    envoyées à un service d’IA externe.
                  </span>
                </label>
                {err('consent')}

                {serverError && (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
                    {serverError}
                  </p>
                )}

                <button type="submit" disabled={sending}
                  className="w-full rounded-xl bg-[#172554] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1E3A8A] disabled:opacity-70">
                  {sending ? '…' : 'Créer mon compte'}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                  Mot de passe stocké uniquement sous forme d’empreinte (argon2)
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
