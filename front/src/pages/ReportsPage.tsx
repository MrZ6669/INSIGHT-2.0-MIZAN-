import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, Filter } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTHLY_FINANCIAL_DATA } from '../data/mockData';
import { Card } from '../components/ui/Card';
import { AgentBadge } from '../components/ui/AgentBadge';
import { exportToCSV, exportToExcelXML, formatCompactTND } from '../utils/formatters';

export const ReportsPage: React.FC = () => {
  const { t, language, anomalies, documents, clientCompanies, addToast } = useApp();

  const [period, setPeriod] = useState<'3m' | '6m' | '12m'>('12m');
  const [clientFilter, setClientFilter] = useState<string>('all');

  const clientScale = useMemo(() => {
    if (clientFilter === 'all') return 1;
    const idx = clientCompanies.findIndex((c) => c.name === clientFilter);
    return 0.18 + (idx >= 0 ? idx * 0.04 : 0.05);
  }, [clientFilter, clientCompanies]);

  const financialSeries = useMemo(() => {
    const slice =
      period === '3m'
        ? MONTHLY_FINANCIAL_DATA.slice(-3)
        : period === '6m'
        ? MONTHLY_FINANCIAL_DATA.slice(-6)
        : MONTHLY_FINANCIAL_DATA;
    return slice.map((row) => ({
      ...row,
      income: Math.round(row.income * clientScale),
      expenses: Math.round(row.expenses * clientScale),
    }));
  }, [period, clientScale]);

  const anomalyDistribution = useMemo(() => {
    const relevant =
      clientFilter === 'all'
        ? anomalies
        : anomalies.filter((a) => a.client === clientFilter);
    const counts = {
      critical: relevant.filter((a) => a.riskLevel === 'critical').length,
      high: relevant.filter((a) => a.riskLevel === 'high').length,
      medium: relevant.filter((a) => a.riskLevel === 'medium').length,
      low: relevant.filter((a) => a.riskLevel === 'low').length,
    };
    return [
      { name: 'Critique', value: counts.critical || 1, color: '#DC2626' },
      { name: 'Élevé', value: counts.high || 1, color: '#F59E0B' },
      { name: 'Moyen', value: counts.medium || 1, color: '#3B82F6' },
      { name: 'Faible', value: counts.low || 1, color: '#16A34A' },
    ];
  }, [anomalies, clientFilter]);

  const docStatsData = [
    {
      category: 'Factures',
      count: documents.filter((d) => d.category === 'invoices').length * 18,
    },
    {
      category: 'Relevés',
      count: documents.filter((d) => d.category === 'bank_statements').length * 24,
    },
    {
      category: 'Reçus',
      count: documents.filter((d) => d.category === 'receipts').length * 32,
    },
    {
      category: 'Fiscaux',
      count: documents.filter((d) => d.category === 'tax_documents').length * 14,
    },
    {
      category: 'Justificatifs',
      count: documents.filter((d) => d.category === 'supporting_documents').length * 21,
    },
  ];

  const aiAgentMetrics = [
    { agent: 'document' as const, accuracy: '98,6%', avgTime: '1,4 s', volume: '248 docs' },
    { agent: 'reconciliation' as const, accuracy: '96,2%', avgTime: '0,8 s', volume: '186 tx' },
    { agent: 'detective' as const, accuracy: '94,8%', avgTime: '1,9 s', volume: '12 alertes' },
    { agent: 'assistant' as const, accuracy: '97,1%', avgTime: '1,1 s', volume: '34 relances' },
  ];

  const handleExportCSV = () => {
    exportToCSV(
      `ComptaFlow_Rapport_${clientFilter === 'all' ? 'Cabinet' : clientFilter}.csv`,
      ['Mois', 'Encaissements (TND)', 'Décaissements (TND)', 'Taux Rapprochement (%)'],
      financialSeries.map((r) => [r.month, r.income, r.expenses, r.reconciledRate])
    );
    addToast({
      type: 'success',
      title: 'Export CSV téléchargé',
      description: 'Les données financières filtrées ont été exportées.',
    });
  };

  const handleExportExcel = () => {
    exportToExcelXML(
      `ComptaFlow_Rapport_${clientFilter === 'all' ? 'Cabinet' : clientFilter}.xls`,
      'Rapports ComptaFlow',
      ['Mois', 'Encaissements (TND)', 'Décaissements (TND)', 'Taux Rapprochement (%)'],
      financialSeries.map((r) => [r.month, r.income, r.expenses, r.reconciledRate])
    );
    addToast({
      type: 'success',
      title: 'Export Excel (.xls) téléchargé',
      description: 'Classeur prêt pour ouverture dans Microsoft Excel.',
    });
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header & Exports */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.reports.title}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.reports.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] shadow-sm transition-colors"
          >
            <Download className="h-4 w-4 text-[#3B82F6]" />
            <span>{t.reports.exportCsv}</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t.reports.exportExcel}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
          <Filter className="h-4 w-4" />
          <span>Filtres d’analyse :</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">{t.documents.allClients} (Portefeuille global)</option>
            {clientCompanies.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs font-semibold">
            {(['3m', '6m', '12m'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3 py-1 uppercase transition-colors ${
                  period === p ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Row 1: Monthly Financial Activity + Reconciliation Success Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-4">
            {t.reports.monthlyActivity}
          </h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financialSeries} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v: unknown) => [formatCompactTND(Number(v)), '']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="income" name={t.dashboard.income} fill="#172554" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name={t.dashboard.expenses} fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-4">
            {t.reports.reconciliationRate}
          </h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={financialSeries} margin={{ top: 5, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[80, 100]} unit="%" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [`${v}%`, 'Taux']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="reconciledRate"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#16A34A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 2: Anomaly Distribution + Document Stats + AI Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-3">
            {t.reports.anomalyDistribution}
          </h2>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={anomalyDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {anomalyDistribution.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs mt-2">
            {anomalyDistribution.map((d) => (
              <div key={d.name} className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 text-[#64748B]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-semibold text-[#0F172A] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-4">{t.reports.docStats}</h2>
          <div className="h-[245px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={docStatsData} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="category" width={75} tick={{ fill: '#0F172A', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" name="Documents" fill="#7C3AED" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-4">
            {t.reports.aiPerformance}
          </h2>
          <div className="space-y-3">
            {aiAgentMetrics.map((m) => (
              <div
                key={m.agent}
                className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <AgentBadge agentId={m.agent} lang={language} />
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Latence moy. {m.avgTime} · {m.volume}
                  </p>
                </div>
                <span className="text-sm font-bold text-[#172554] tabular-nums">{m.accuracy}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
