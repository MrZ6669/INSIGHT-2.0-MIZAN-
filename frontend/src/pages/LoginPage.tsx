import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Shield,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
// Fictitious demo usernames shown as shortcuts: they only fill the field; the password is always required.
const DEMO_ACCOUNTS = {
  admin: { name: 'admin', email: 'admin', companyName: '' },
  accountant: { name: 'comptable', email: 'comptable', companyName: '' },
  client: { name: 'bluecoast', email: 'bluecoast', companyName: 'BlueCoast Logistics SARL (fictitious)' },
} as const;
import { BrandLogo } from '../components/ui/BrandLogo';
import { Modal } from '../components/ui/Modal';
import { getHomeRouteForRole, getUserRoleLabel } from '../utils/auth';
import type { Language, UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const {
    t,
    language,
    setLanguage,
    currentUser,
    isAuthenticated,
    loginWithEmail,
    resetUserPasswordSimulation,
    addToast,
  } = useApp();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<UserRole>('accountant');
  const [email, setEmail] = useState<string>(DEMO_ACCOUNTS.accountant.email);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState<string>('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated && currentUser) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }

  const handleSelectRolePreset = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      addToast({ type: 'error', title: 'Veuillez saisir votre adresse e-mail' });
      return;
    }
    setLoading(true);
    void (async () => {
      const user = await loginWithEmail(email, selectedRole, password);
      setLoading(false);
      if (!user) return;
      addToast({
        type: 'success',
        title: `Bienvenue ${user.name}`,
        description: getUserRoleLabel(user, language),
      });
      navigate(getHomeRouteForRole(user.role), { replace: true });
    })();
  };

  const handleDemoAccess = (role: UserRole) => {
    handleSelectRolePreset(role);
    addToast({ type: 'info', title: t.login.password, description: DEMO_ACCOUNTS[role].email });
  };

  const handleSendReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      addToast({ type: 'error', title: 'Veuillez saisir votre adresse e-mail' });
      return;
    }
    resetUserPasswordSimulation(resetEmail);
    setForgotOpen(false);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Left Brand Presentation Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between bg-[#172554] text-white p-10 xl:p-14 relative overflow-hidden">
        {/* Subtle geometric grid background */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #FFFFFF 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo light size="lg" />
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
            INSIGHT 2.0 · Fintech SaaS
          </span>
        </div>

        <div className="relative z-10 my-auto py-10 max-w-xl space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-3 py-1 text-xs font-medium text-[#93C5FD]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>4 Agents IA spécialisés pour cabinets comptables</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight leading-[1.2] text-white">
              {t.login.heroTitle}
            </h1>
            <p className="text-sm xl:text-base text-slate-300 leading-relaxed">
              {t.login.heroSubtitle}
            </p>
          </div>

          {/* Minimal Geometric Accounting + AI Illustration */}
          <div className="rounded-2xl border border-white/15 bg-white/[0.06] backdrop-blur-sm p-5">
            <svg
              viewBox="0 0 460 150"
              fill="none"
              className="w-full h-auto"
              aria-label="Illustration analyse comptable et rapprochement IA"
            >
              {/* Document Card */}
              <rect
                x="10"
                y="18"
                width="135"
                height="114"
                rx="10"
                fill="#0F172A"
                fillOpacity="0.45"
                stroke="#3B82F6"
                strokeOpacity="0.5"
              />
              <rect x="24" y="34" width="60" height="7" rx="3.5" fill="#93C5FD" />
              <rect x="24" y="50" width="102" height="5" rx="2.5" fill="#475569" />
              <rect x="24" y="62" width="84" height="5" rx="2.5" fill="#475569" />
              <rect x="24" y="84" width="102" height="16" rx="4" fill="#1E293B" />
              <text x="32" y="95" fill="#E2E8F0" fontSize="9" fontFamily="Inter, sans-serif">
                Facture lue · TTC
              </text>
              <rect x="24" y="108" width="54" height="12" rx="6" fill="#16A34A" fillOpacity="0.25" />
              <text x="32" y="117" fill="#4ADE80" fontSize="8" fontFamily="Inter, sans-serif">
                TVA vérifiée
              </text>

              {/* Connecting flow lines */}
              <path
                d="M150 75H198"
                stroke="#3B82F6"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              <circle cx="174" cy="75" r="4" fill="#7C3AED" />

              {/* Center AI Agent Core */}
              <rect
                x="200"
                y="26"
                width="112"
                height="98"
                rx="14"
                fill="#1E3A8A"
                stroke="#7C3AED"
                strokeOpacity="0.7"
              />
              <circle cx="256" cy="58" r="16" fill="#7C3AED" fillOpacity="0.25" stroke="#A78BFA" />
              <path
                d="M249 58L254 63L264 53"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="256"
                y="90"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10"
                fontWeight="600"
                fontFamily="Inter, sans-serif"
              >
                MIZAN Core
              </text>
              <text
                x="256"
                y="105"
                textAnchor="middle"
                fill="#93C5FD"
                fontSize="8.5"
                fontFamily="Inter, sans-serif"
              >
                Contrôle humain
              </text>

              <path
                d="M316 75H354"
                stroke="#16A34A"
                strokeWidth="2"
              />

              {/* Validation & Ledger Card */}
              <rect
                x="356"
                y="26"
                width="94"
                height="98"
                rx="10"
                fill="#0F172A"
                fillOpacity="0.45"
                stroke="#16A34A"
                strokeOpacity="0.55"
              />
              <text x="368" y="47" fill="#94A3B8" fontSize="8" fontFamily="Inter, sans-serif">
                Relevé bancaire
              </text>
              <rect x="368" y="57" width="70" height="22" rx="5" fill="#16A34A" fillOpacity="0.2" />
              <text x="375" y="71" fill="#4ADE80" fontSize="9" fontWeight="600" fontFamily="Inter, sans-serif">
                Rapproché
              </text>
              <text x="368" y="96" fill="#E2E8F0" fontSize="8.5" fontFamily="Inter, sans-serif">
                Ligne ↔ facture
              </text>
              <text x="368" y="110" fill="#94A3B8" fontSize="8" fontFamily="Inter, sans-serif">
                Validé par le comptable
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-4 text-xs text-slate-300">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#3B82F6] shrink-0 mt-0.5" />
              <span>Conformité fiscale tunisienne (TVA & RS)</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#3B82F6] shrink-0 mt-0.5" />
              <span>Détection explicable des doublons</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#3B82F6] shrink-0 mt-0.5" />
              <span>Contrôle humain obligatoire</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>© 2026 MIZAN AI</span>
          <span>{t.login.tagline}</span>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-6 sm:p-10 bg-white">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandLogo size="sm" />
          </div>
          <div className="ms-auto flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-0.5">
            <Globe className="h-3.5 w-3.5 text-slate-400 mx-1.5" />
            {(['fr', 'en', 'ar'] as Language[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold uppercase transition-colors ${
                  language === lang
                    ? 'bg-[#172554] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-7">
            <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {t.login.welcomeBack}
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B]">{t.login.signInSubtitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                {t.login.email}
              </label>
              <input
                type="text" autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="comptable"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                {t.login.password}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 pe-10 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute top-1/2 -translate-y-1/2 end-3 text-slate-400 hover:text-slate-600"
                  aria-label="Afficher le mot de passe"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-[#64748B] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#172554] focus:ring-[#3B82F6]"
                />
                <span>{t.login.rememberMe}</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-xs font-medium text-[#3B82F6] hover:text-[#1D4ED8] hover:underline"
              >
                {t.login.forgotPassword}
              </button>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#172554] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-70 transition-colors shadow-sm"
              >
                <span>{loading ? '...' : t.login.signIn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          <p className="mt-4 text-center text-xs text-[#64748B]">
            Nouvelle entreprise cliente ?{' '}
            <Link to="/signup" className="font-semibold text-[#3B82F6] hover:underline">
              Créer un compte
            </Link>
          </p>

          {/* Role-Based Demo Access Selector */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#7C3AED]" />
                <span className="text-xs font-semibold text-[#0F172A]">
                  {t.roleAuth.demoSectionTitle}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    role: 'admin' as const,
                    title: t.roleAuth.roleAdmin,
                    icon: Shield,
                    accent: 'text-[#7C3AED] bg-[#7C3AED]/10',
                  },
                  {
                    role: 'accountant' as const,
                    title: t.roleAuth.roleAccountant,
                    icon: Briefcase,
                    accent: 'text-[#172554] bg-[#172554]/10',
                  },
                  {
                    role: 'client' as const,
                    title: t.roleAuth.roleClient,
                    icon: Building2,
                    accent: 'text-[#3B82F6] bg-[#3B82F6]/10',
                  },
                ] as const
              ).map((item) => {
                const account = DEMO_ACCOUNTS[item.role];
                const Icon = item.icon;
                const isSelected = selectedRole === item.role;
                return (
                  <div
                    key={item.role}
                    onClick={() => handleSelectRolePreset(item.role)}
                    className={`flex items-center justify-between gap-3 rounded-xl border bg-white p-2.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[#3B82F6] ring-1 ring-[#3B82F6]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#0F172A]">
                            {account.name}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#172554]">
                            {item.title}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[#64748B]">
                          {account.companyName ? `${account.companyName} · ` : ''}
                          {account.email}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDemoAccess(item.role);
                      }}
                      className="shrink-0 rounded-lg bg-[#172554] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
                    >
                      {t.login.demoAccess.split(' ')[0]}
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-[#64748B] leading-relaxed">
              {t.roleAuth.demoDisclaimer}
            </p>
          </div>

          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#64748B]">
            <ShieldCheck className="h-4 w-4 text-[#16A34A] shrink-0" />
            <span>{t.login.confidentiality}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
          <Lock className="h-3 w-3" />
          <span>TLS 1.3 · Hébergement souverain conforme</span>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={t.login.forgotModalTitle}
        subtitle={t.login.forgotModalDesc}
      >
        <form onSubmit={handleSendReset} className="space-y-4">
          <input
            type="email"
            required
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
            >
              {t.documents.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
            >
              {t.login.sendReset}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
