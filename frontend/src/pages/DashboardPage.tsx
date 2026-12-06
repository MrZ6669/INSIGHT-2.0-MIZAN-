import React, { useState } from 'react';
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
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileScan,
  GitCompareArrows,
  Lightbulb,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CashflowForecast, DeadlineRadar, LegalPointsPanel } from '../components/insights/Insights';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';
import { formatCompactTND } from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const { t, language, kpis, transactions, validations, monthlyFinancial, activityLogs, anomalies, missingDocRequests } = useApp();
  const navigate = useNavigate();
  const [chartPeriod, setChartPeriod] = useState<'6m' | '12m'>('12m');

  const chartData =
    chartPeriod === '6m' ? monthlyFinancial.slice(-6) : monthlyFinancial;

  const matchedCount = transactions.filter((tx) => tx.status === 'matched').length;
  const potentialCount = transactions.filter((tx) => tx.status === 'potential_match').length;
  const unmatchedCount = transactions.filter((tx) => tx.status === 'unmatched').length;
  const displayMatched = matchedCount;
  const displayPotential = potentialCount;
  const displayUnmatched = unmatchedCount;
  const progressPct = transactions.length ? Math.round((matchedCount / transactions.length) * 100) : 0;

  const kpiCards = [
    {
      label: t.dashboard.kpiDocs,
      value: kpis.documentsAnalyzed,
      delta: '',
      positive: true,
      icon: FileScan,
      accent: 'text-[#3B82F6] bg-[#3B82F6]/10',
      route: '/ai-analysis',
    },
    {
      label: t.dashboard.kpiReconciled,
      value: kpis.transactionsReconciled,
      delta: '',
      positive: true,
      icon: GitCompareArrows,
      accent: 'text-[#16A34A] bg-[#16A34A]/10',
      route: '/reconciliation',
    },
    {
      label: t.dashboard.kpiAnomalies,
      value: kpis.anomaliesDetected,
      delta: '',
      positive: true,
      icon: ShieldAlert,
      accent: 'text-[#DC2626] bg-[#DC2626]/10',
      route: '/anomalies',
    },
    {
      label: t.dashboard.kpiValidations,
      value: kpis.pendingValidations,
      delta: `${validations.filter((v) => v.status === 'pending' && (v.priority === 'urgent' || v.priority === 'high')).length} urgentes`,
      positive: false,
      icon: CheckSquare,
      accent: 'text-[#7C3AED] bg-[#7C3AED]/10',
      route: '/validation',
    },
  ];

  // Real latest events from the audit log (server), newest first.
  const recentAiActivities = activityLogs.slice(0, 4).map((l) => ({
    id: l.id,
    agent: (l.actorType === 'ai' ? 'document' : 'assistant') as 'document' | 'assistant',
    title: l.action,
    detail: [l.client, l.result].filter(Boolean).join(' · '),
    time: new Date(l.timestamp).toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-GB' : 'fr-FR'),
    status: (l.approvalStatus === 'rejected' ? 'danger' : l.approvalStatus === 'pending_approval' ? 'violet' : 'success') as
      'danger' | 'violet' | 'success',
    route: '/activity-logs',
  }));

  const pendingTopActions = validations
    .filter((v) => v.status === 'pending')
    .slice(0, 4);

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.dashboard.greeting}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.dashboard.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => navigate('/ai-analysis')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] hover:text-[#172554] transition-colors shadow-sm"
          >
            <FileScan className="h-4 w-4 text-[#3B82F6]" />
            <span>{t.aiAnalysis.runAnalysis}</span>
          </button>
          <button
            onClick={() => navigate('/validation')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors shadow-sm"
          >
            <CheckSquare className="h-4 w-4" />
            <span>
              {t.nav.validation} ({kpis.pendingValidations})
            </span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <button
              key={idx}
              onClick={() => navigate(kpi.route)}
              className="text-start group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card hover:border-[#3B82F6]/40 hover:shadow-elevated transition-all"
            >
              <div className="flex items-start justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#3B82F6] transition-colors" />
              </div>
              <div className="mt-4">
                <p className="text-xs font-medium text-[#64748B]">{kpi.label}</p>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
                    {kpi.value}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      kpi.positive
                        ? 'bg-[#16A34A]/10 text-[#15803D]'
                        : 'bg-[#7C3AED]/10 text-[#6D28D9]'
                    }`}
                  >
                    {kpi.positive ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {kpi.delta}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{t.dashboard.vsLastMonth}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Smart deadline radar + predictive cash flow (computed by the server) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6"><DeadlineRadar limit={6} /></div>
        <div className="lg:col-span-6"><CashflowForecast /></div>
      </div>
      <LegalPointsPanel />

      {/* Chart + Reconciliation Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                {t.dashboard.financialActivity}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Portefeuille consolidé des dossiers clients du cabinet
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-[#0F172A] font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3B82F6]" />
                  {t.dashboard.income}
                </span>
                <span className="flex items-center gap-1.5 text-[#64748B] font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
                  {t.dashboard.expenses}
                </span>
              </div>
              <div className="flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-[11px] font-semibold">
                <button
                  onClick={() => setChartPeriod('6m')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    chartPeriod === '6m'
                      ? 'bg-white text-[#172554] shadow-sm'
                      : 'text-[#64748B]'
                  }`}
                >
                  6M
                </button>
                <button
                  onClick={() => setChartPeriod('12m')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    chartPeriod === '12m'
                      ? 'bg-white text-[#172554] shadow-sm'
                      : 'text-[#64748B]'
                  }`}
                >
                  12M
                </button>
              </div>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatCompactTND(Number(value)), '']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name={t.dashboard.income}
                  stroke="#3B82F6"
                  strokeWidth={2.5}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name={t.dashboard.expenses}
                  stroke="#7C3AED"
                  strokeWidth={2.2}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Reconciliation Progress + AI Insights */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          <Card className="flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {t.dashboard.reconciliationProgress}
                </h2>
                <span className="rounded-full bg-[#16A34A]/10 px-2.5 py-0.5 text-xs font-semibold text-[#16A34A] tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                Cycle bancaire du mois
              </p>

              <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#172554] via-[#3B82F6] to-[#16A34A] transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="mt-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-[#0F172A] font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
                    {t.dashboard.matched}
                  </span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {displayMatched}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-[#0F172A] font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                    {t.dashboard.potentialMatches}
                  </span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {displayPotential}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-[#0F172A] font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
                    {t.dashboard.unmatched}
                  </span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {displayUnmatched}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate('/reconciliation')}
              className="mt-5 w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-[#172554] hover:border-[#3B82F6] hover:bg-slate-50 transition-colors"
            >
              <span>Ouvrir le rapprochement</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </Card>

          {/* Compact AI Insights Card */}
          <Card className="border-[#7C3AED]/20 bg-gradient-to-br from-white to-[#7C3AED]/[0.04]">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7C3AED]/10 text-[#7C3AED]">
                <Lightbulb className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-[#0F172A]">{t.dashboard.aiInsights}</h3>
            </div>
            <ul className="space-y-2 text-xs text-[#64748B] leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#0F172A]">
                    {anomalies.filter((a) => a.riskLevel === 'critical' && a.status === 'open').length}
                  </strong>{' '}
                  {language === 'en' ? 'critical alert(s) to review' : language === 'ar' ? 'تنبيه(ات) حرجة للمراجعة' : 'alerte(s) critique(s) à examiner'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="h-3.5 w-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#0F172A]">
                    {missingDocRequests.filter((m) => m.status === 'pending').length}
                  </strong>{' '}
                  {language === 'en' ? 'document(s) awaited from clients' : language === 'ar' ? 'وثيقة(وثائق) في انتظار الحرفاء' : 'pièce(s) attendue(s) des clients'}
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </div>

      {/* Bottom Row: Recent AI Activity + Pending Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.dashboard.recentAiActivity}
            </h2>
            <button
              onClick={() => navigate('/activity-logs')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentAiActivities.map((act) => (
              <button
                key={act.id}
                onClick={() => navigate(act.route)}
                className="w-full py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-start hover:bg-slate-50/80 px-2 -mx-2 rounded-xl transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <AgentBadge agentId={act.agent} lang={language} />
                    <span className="text-[11px] text-slate-400">{act.time}</span>
                  </div>
                  <p className="text-sm font-medium text-[#0F172A] truncate">{act.title}</p>
                  <p className="text-xs text-[#64748B] truncate">{act.detail}</p>
                </div>
                <Badge variant={act.status} className="self-start sm:self-center">
                  {act.status === 'success'
                    ? 'Complété'
                    : act.status === 'danger'
                    ? 'Alerte critique'
                    : 'Validation requise'}
                </Badge>
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.dashboard.pendingActions}
            </h2>
            <button
              onClick={() => navigate('/validation')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="space-y-2.5">
            {pendingTopActions.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate('/validation')}
                className="w-full text-start rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 hover:border-[#3B82F6]/40 hover:bg-white transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold text-[#64748B]">{item.client}</span>
                  <Badge
                    variant={
                      item.priority === 'urgent'
                        ? 'danger'
                        : item.priority === 'high'
                        ? 'warning'
                        : 'primary'
                    }
                  >
                    {item.priority === 'urgent'
                      ? 'Urgent'
                      : item.priority === 'high'
                      ? 'Priorité haute'
                      : 'Normale'}
                  </Badge>
                </div>
                <p className="text-xs font-semibold text-[#0F172A] line-clamp-1">
                  {item.pendingAction}
                </p>
                <p className="text-[11px] text-[#64748B] mt-1 line-clamp-1">
                  {item.aiRecommendation}
                </p>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
