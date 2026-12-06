import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckSquare,
  FileScan,
  Info,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_ACTIVITY_SERIES } from '../../data/mockData';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatCompactTND, formatTND } from '../../utils/formatters';

export const AdminDashboardPage: React.FC = () => {
  const {
    t,
    language,
    clientCompanies,
    accountants,
    platformUsers,
    onboardingDocs,
    accountingTasks,
    kpis,
    globalEvents,
    systemSettings,
  } = useApp();
  const navigate = useNavigate();

  const totalOnboardingDocs = onboardingDocs.length;
  const validatedOnboardingDocs = onboardingDocs.filter((d) => d.status === 'valide').length;
  const onboardingPct = totalOnboardingDocs > 0 ? Math.round((validatedOnboardingDocs / totalOnboardingDocs) * 100) : 0;

  const totalTasks = accountingTasks.length;
  const doneTasks = accountingTasks.filter((tk) => tk.status === 'termine').length;
  const taskCompletionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const overdueTasks = accountingTasks.filter((tk) => tk.status === 'en_retard');

  const activeAccountants = accountants.filter((a) => a.status === 'active').length;
  const totalManagedVolume = clientCompanies.reduce((sum, c) => sum + c.monthlyVolumeTnd, 0);

  const summaryCards = [
    {
      label: t.adminPages.totalClients,
      value: clientCompanies.length,
      sub: `${clientCompanies.filter((c) => c.status === 'active').length} actifs`,
      icon: Building2,
      accent: 'text-[#3B82F6] bg-[#3B82F6]/10',
      route: '/admin/clients',
    },
    {
      label: t.adminPages.activeAccountants,
      value: activeAccountants,
      sub: `${accountants.length} au cabinet`,
      icon: Briefcase,
      accent: 'text-[#172554] bg-[#172554]/10',
      route: '/admin/accountants',
    },
    {
      label: t.adminPages.totalUsers,
      value: platformUsers.length,
      sub: `${platformUsers.filter((u) => u.status === 'active').length} actifs`,
      icon: Users,
      accent: 'text-[#7C3AED] bg-[#7C3AED]/10',
      route: '/admin/users',
    },
    {
      label: t.adminPages.aiDocsProcessed,
      value: kpis.documentsAnalyzed,
      sub: `Seuil OCR ${systemSettings.ocrConfidenceThreshold}%`,
      icon: FileScan,
      accent: 'text-[#16A34A] bg-[#16A34A]/10',
      route: '/admin/monitoring',
    },
    {
      label: t.adminPages.pendingValidations,
      value: kpis.pendingValidations,
      sub: 'Contrôle humain requis',
      icon: CheckSquare,
      accent: 'text-[#F59E0B] bg-[#F59E0B]/10',
      route: '/admin/monitoring',
    },
  ];

  const recentClients = [...clientCompanies].slice(0, 5);
  const recentAccountantEvents = globalEvents
    .filter((e) => e.userRole === 'accountant' || e.category === 'validation')
    .slice(0, 5);
  const systemAlerts = globalEvents
    .filter((e) => e.severity === 'critical' || e.severity === 'warning')
    .slice(0, 4);

  const getAccountantName = (id: string) =>
    accountants.find((a) => a.id === id)?.name || 'Non assigné';

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.adminPages.overviewTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.adminPages.overviewSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs shadow-sm">
            <span className="text-[#64748B]">Volume mensuel géré :</span>{' '}
            <strong className="text-[#172554] tabular-nums">
              {formatTND(totalManagedVolume, language)}
            </strong>
          </div>
          <button
            onClick={() => navigate('/admin/clients')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            <Building2 className="h-4 w-4" />
            <span>{t.adminPages.addClient}</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {summaryCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <button
              key={i}
              onClick={() => navigate(card.route)}
              className="text-start group rounded-2xl border border-slate-200/80 bg-white p-4.5 p-5 shadow-card hover:border-[#3B82F6]/40 hover:shadow-elevated transition-all"
            >
              <div className="flex items-start justify-between">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#3B82F6] transition-colors" />
              </div>
              <p className="mt-3.5 text-xs font-medium text-[#64748B]">{card.label}</p>
              <p className="mt-1 text-2xl font-semibold text-[#0F172A] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Platform Activity Chart + System Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                {t.adminPages.platformActivity}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Documents traités par l’IA, validations humaines et volume financier mensuel (TND)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-[#0F172A]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#172554]" />
                Documents IA
              </span>
              <span className="flex items-center gap-1.5 font-medium text-[#64748B]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3B82F6]" />
                Validations
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={PLATFORM_ACTIVITY_SERIES}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="adminDocsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#172554" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#172554" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="adminValGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    String(name) === 'volumeTnd'
                      ? formatCompactTND(Number(value))
                      : Number(value),
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="documents"
                  name="Documents IA"
                  stroke="#172554"
                  strokeWidth={2.4}
                  fill="url(#adminDocsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="validations"
                  name="Validations"
                  stroke="#3B82F6"
                  strokeWidth={2.2}
                  fill="url(#adminValGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#0F172A]">
                {t.adminPages.systemAlerts}
              </h2>
              <button
                onClick={() => navigate('/admin/monitoring')}
                className="text-xs font-semibold text-[#3B82F6] hover:underline"
              >
                {t.dashboard.viewAll}
              </button>
            </div>

            <div className="space-y-2.5">
              {systemAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-3 text-xs ${
                    alert.severity === 'critical'
                      ? 'border-[#DC2626]/25 bg-[#DC2626]/[0.04]'
                      : 'border-[#F59E0B]/25 bg-[#F59E0B]/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                      {alert.severity === 'critical' ? (
                        <AlertOctagon className="h-3.5 w-3.5 text-[#DC2626]" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B]" />
                      )}
                      {alert.action}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">{alert.details}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {alert.timestamp} · {alert.userName}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              <span className="font-medium text-[#0F172A]">
                MFA : {systemSettings.mfaRequired ? 'Activé' : 'Optionnel'}
              </span>
            </div>
            <button
              onClick={() => navigate('/admin/settings')}
              className="font-semibold text-[#172554] hover:underline"
            >
              Configurer
            </button>
          </div>
        </Card>
      </div>

      {/* Onboarding & Tax Obligations Oversight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Avancement Onboarding Clients</h2>
              <p className="text-xs text-[#64748B]">
                {validatedOnboardingDocs}/{totalOnboardingDocs} pièces juridiques validées ({onboardingPct}%)
              </p>
            </div>
            <button
              onClick={() => navigate('/admin/clients')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              Gérer dossiers
            </button>
          </div>
          <div className="space-y-2.5">
            {clientCompanies.slice(0, 5).map((comp) => {
              const docs = onboardingDocs.filter((d) => d.clientId === comp.id);
              const valid = docs.filter((d) => d.status === 'valide').length;
              const pct = docs.length > 0 ? Math.round((valid / docs.length) * 100) : 0;
              return (
                <div key={comp.id} className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-2.5">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[#0F172A]">{comp.name}</span>
                    <span className="font-semibold text-[#172554] tabular-nums">
                      {valid}/{docs.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct === 100 ? 'bg-[#16A34A]' : 'bg-[#3B82F6]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Tâches & Obligations en Retard</h2>
              <p className="text-xs text-[#64748B]">
                Taux d'achèvement : {doneTasks}/{totalTasks} tâches terminées ({taskCompletionPct}%)
              </p>
            </div>
            <Badge variant={overdueTasks.length > 0 ? 'danger' : 'success'}>
              {overdueTasks.length} en retard
            </Badge>
          </div>
          <div className="space-y-2">
            {accountingTasks.slice(0, 5).map((tk) => (
              <div
                key={tk.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A] truncate">{tk.obligationLabel}</p>
                  <p className="text-[11px] text-[#64748B] truncate">
                    {tk.companyName} · Échéance {tk.dueDate}
                  </p>
                </div>
                <Badge
                  variant={
                    tk.status === 'en_retard'
                      ? 'danger'
                      : tk.status === 'termine'
                      ? 'success'
                      : tk.status === 'en_cours'
                      ? 'primary'
                      : 'warning'
                  }
                >
                  {tk.status === 'en_retard'
                    ? 'En retard'
                    : tk.status === 'termine'
                    ? 'Terminé'
                    : tk.status === 'en_cours'
                    ? 'En cours'
                    : tk.status === 'pret_a_valider'
                    ? 'Prêt à valider'
                    : tk.status === 'en_attente_documents'
                    ? 'Attente docs'
                    : 'À préparer'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Recent Clients + Recent Accountant Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.adminPages.recentClients}
            </h2>
            <button
              onClick={() => navigate('/admin/clients')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-[#64748B]">
                  <th className="py-2 text-start">Entreprise</th>
                  <th className="py-2 text-start">Matricule Fiscal</th>
                  <th className="py-2 text-start">Comptable</th>
                  <th className="py-2 text-end">Volume / mois</th>
                  <th className="py-2 text-end">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentClients.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pe-3">
                      <p className="font-semibold text-[#0F172A]">{c.name}</p>
                      <p className="text-[11px] text-[#64748B]">{c.sector}</p>
                    </td>
                    <td className="py-2.5 pe-3 font-mono text-[11px] text-[#172554]">
                      {c.matriculeFiscal}
                    </td>
                    <td className="py-2.5 pe-3 text-[#64748B]">
                      {getAccountantName(c.assignedAccountantId)}
                    </td>
                    <td className="py-2.5 pe-3 text-end font-semibold tabular-nums">
                      {formatTND(c.monthlyVolumeTnd, language)}
                    </td>
                    <td className="py-2.5 text-end">
                      <Badge
                        variant={
                          c.status === 'active'
                            ? 'success'
                            : c.status === 'pending_onboarding'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {c.status === 'active'
                          ? 'Actif'
                          : c.status === 'pending_onboarding'
                          ? 'Onboarding'
                          : 'Suspendu'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.adminPages.recentAccountantActivity}
            </h2>
            <button
              onClick={() => navigate('/admin/monitoring')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentAccountantEvents.map((ev) => (
              <div key={ev.id} className="py-3 flex items-start gap-2.5 text-xs">
                <Info className="h-4 w-4 text-[#3B82F6] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">{ev.userName}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{ev.timestamp}</span>
                  </div>
                  <p className="text-[#0F172A] mt-0.5">{ev.action}</p>
                  <p className="text-[11px] text-[#64748B] truncate">{ev.details}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
