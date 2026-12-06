import React, { useMemo, useState } from 'react';
import { ClientChip, ClientFolderBar, ClientSection, groupByClient, useClientFolder } from '../components/ui/ClientFolderBar';

// Readable names for the rule codes (display only; the rules themselves live on the server).
const ANOMALY_LABELS: Record<string, string> = {
  DUPLICATE_INVOICE: 'Facture en double',
  BANK_DETAILS_CHANGED: 'Coordonnées bancaires modifiées',
  NEW_SUPPLIER: 'Nouveau fournisseur',
  AMOUNT_OUTLIER: 'Montant inhabituel',
  TOTAL_MISMATCH: 'Totaux incohérents',
  TAX_ID_MISSING: 'Matricule fiscal manquant',
  PROMPT_INJECTION: 'Instructions suspectes dans le document',
  EINVOICE_EXPECTED: 'Facture électronique attendue',
  EINVOICE_UNSURE: 'Format électronique à vérifier',
};
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Download,
  FileText,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';
import { downloadTextFile, formatTND } from '../utils/formatters';
import type { AnomalyItem, AnomalyStatus, RiskLevel } from '../types';

export const AnomalyDetectionPage: React.FC = () => {
  const { t, language, anomalies: all_anomalies, updateAnomalyStatus, addToast } = useApp();
  const folder = useClientFolder();
  const anomalies = folder.filter(all_anomalies);

  const [selectedAnomaly, setSelectedAnomaly] = useState<AnomalyItem | null>(
    anomalies[0] || null
  );
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AnomalyStatus>('all');
  const [search, setSearch] = useState('');

  const filteredAnomalies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return anomalies.filter((a) => {
      if (riskFilter !== 'all' && a.riskLevel !== riskFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.id.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q) ||
        a.supplier.toLowerCase().includes(q) ||
        a.client.toLowerCase().includes(q)
      );
    });
  }, [anomalies, riskFilter, statusFilter, search]);

  const activeSelection = selectedAnomaly
    ? anomalies.find((a) => a.id === selectedAnomaly.id) || selectedAnomaly
    : null;

  const totalCount = anomalies.length;
  const criticalCount = anomalies.filter((a) => a.riskLevel === 'critical').length;
  const warningsCount = anomalies.filter(
    (a) => a.riskLevel === 'high' || a.riskLevel === 'medium'
  ).length;
  const resolvedCount = anomalies.filter((a) => a.status === 'resolved').length;

  const renderRiskBadge = (level: RiskLevel, score: number) => {
    const variant =
      level === 'critical'
        ? 'danger'
        : level === 'high'
        ? 'warning'
        : level === 'medium'
        ? 'primary'
        : 'neutral';
    const label =
      level === 'critical'
        ? 'Critique'
        : level === 'high'
        ? 'Élevé'
        : level === 'medium'
        ? 'Moyen'
        : 'Faible';
    return (
      <Badge variant={variant}>
        <span>{label}</span>
        <span className="opacity-80 tabular-nums">({score}/100)</span>
      </Badge>
    );
  };

  const handleGenerateReport = (item: AnomalyItem) => {
    const reportText = [
      `MIZAN AI — RAPPORT D'INVESTIGATION FINANCIÈRE`,
      `====================================================`,
      `ID Anomalie       : ${item.id}`,
      `Date détection    : ${item.detectionDate}`,
      `Client            : ${item.client}`,
      `Fournisseur       : ${item.supplier}`,
      `Type d'anomalie   : ${item.type}`,
      `Montant concerné  : ${formatTND(item.amount, language)}`,
      `Niveau de risque  : ${item.riskLevel.toUpperCase()} (${item.riskScore}/100)`,
      `Statut actuel     : ${item.status}`,
      ``,
      `1. DESCRIPTION`,
      `${item.description}`,
      ``,
      `2. VALEURS DÉTECTÉES vs ATTENDUES`,
      ...item.detectedValues.map((d) => `  - Détecté : ${d.label} = ${d.value}`),
      ...item.expectedValues.map((e) => `  - Attendu : ${e.label} = ${e.value}`),
      ``,
      `3. EXPLICATION DETECTIVE AGENT`,
      `${item.aiExplanation}`,
      ``,
      `4. ACTION RECOMMANDÉE`,
      `${item.recommendedAction}`,
      ``,
      `Documents liés    : ${item.relatedDocuments.join(', ')}`,
      `Transactions      : ${item.relatedTransactions.join(', ')}`,
    ].join('\n');

    downloadTextFile(`Rapport_Investigation_${item.id}.txt`, reportText);
    addToast({
      type: 'success',
      title: "Rapport d'investigation généré",
      description: `Rapport_${item.id}.txt téléchargé avec les explications complètes.`,
    });
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <ClientFolderBar items={all_anomalies} folder={folder} flag={(a) => (a as { status?: string; riskLevel?: string }).status === 'open' && (a as { riskLevel?: string }).riskLevel === 'critical'} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {t.anomalies.title}
            </h1>
            <AgentBadge agentId="detective" lang={language} />
          </div>
          <p className="text-sm text-[#64748B] mt-1">{t.anomalies.subtitle}</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.anomalies.total}</p>
            <p className="mt-1 text-2xl font-semibold text-[#0F172A] tabular-nums">{totalCount}</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#172554]/10 text-[#172554] flex items-center justify-center">
            <ShieldAlert className="h-5 w-5" />
          </div>
        </Card>
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.anomalies.critical}</p>
            <p className="mt-1 text-2xl font-semibold text-[#DC2626] tabular-nums">
              {criticalCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center">
            <AlertOctagon className="h-5 w-5" />
          </div>
        </Card>
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.anomalies.warnings}</p>
            <p className="mt-1 text-2xl font-semibold text-[#F59E0B] tabular-nums">
              {warningsCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] flex items-center justify-center">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </Card>
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.anomalies.resolved}</p>
            <p className="mt-1 text-2xl font-semibold text-[#16A34A] tabular-nums">
              {resolvedCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par ID, fournisseur, type d'anomalie..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AnomalyStatus)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Tous statuts</option>
            <option value="open">Ouvertes</option>
            <option value="investigating">En investigation</option>
            <option value="resolved">Résolues</option>
            <option value="dismissed">Ignorées</option>
          </select>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
          {(
            [
              { id: 'all', label: t.common.all },
              { id: 'critical', label: 'Critique' },
              { id: 'high', label: 'Élevé' },
              { id: 'medium', label: 'Moyen' },
              { id: 'low', label: 'Faible' },
            ] as const
          ).map((level) => (
            <button
              key={level.id}
              onClick={() => setRiskFilter(level.id)}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                riskFilter === level.id
                  ? 'bg-white text-[#172554] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {level.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Main Split: anomaly cards grouped by client + investigation panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className={`${activeSelection ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-4`}>
          {filteredAnomalies.length === 0 && (
            <Card className="text-center text-xs text-[#64748B]">Aucune anomalie pour ce filtre.</Card>
          )}
          {groupByClient(filteredAnomalies, (a) => ({
            id: (a as AnomalyItem & { clientId?: string }).clientId || a.client,
            name: a.client,
          })).map((group) => (
            <ClientSection
              key={group.id}
              id={group.id}
              name={group.name}
              count={group.items.length}
              flagged={group.items.filter((a) => a.status === 'open' && a.riskLevel === 'critical').length}
              flaggedLabel="critique(s)"
            >
              <div className={`grid grid-cols-1 gap-3 ${activeSelection ? '' : 'md:grid-cols-2 2xl:grid-cols-3'}`}>
                {group.items.map((item) => {
                  const isSelected = activeSelection?.id === item.id;
                  const accent =
                    item.riskLevel === 'critical' ? '#DC2626' : item.riskLevel === 'high' ? '#F59E0B' : item.riskLevel === 'medium' ? '#3B82F6' : '#94A3B8';
                  return (
                    <article
                      key={item.id}
                      onClick={() => setSelectedAnomaly(item)}
                      className={`cursor-pointer rounded-xl border bg-white p-3.5 text-xs transition-all hover:shadow-md ${
                        isSelected ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/20' : 'border-slate-200'
                      }`}
                      style={{ borderInlineStart: `4px solid ${accent}` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <ClientChip
                          id={(item as AnomalyItem & { clientId?: string }).clientId || item.client}
                          name={item.client}
                        />
                        {renderRiskBadge(item.riskLevel, item.riskScore)}
                      </div>
                      <p className="mt-2.5 text-sm font-semibold text-[#0F172A]">{ANOMALY_LABELS[item.type] ?? item.type}</p>
                      <p className="font-mono text-[10px] text-slate-400">{item.type}</p>
                      <p className="mt-1.5 text-[#0F172A]">
                        <span className="text-[#64748B]">Fournisseur : </span>
                        <span className="font-medium">{item.supplier || '—'}</span>
                      </p>
                      {item.aiExplanation && (
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[#64748B]">{item.aiExplanation}</p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums text-[#0F172A]">{formatTND(item.amount, language)}</span>
                          <span className="tabular-nums text-[10px] text-slate-400">{item.detectionDate}</span>
                        </div>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Badge
                            variant={item.status === 'resolved' ? 'success' : item.status === 'investigating' ? 'warning' : item.status === 'dismissed' ? 'neutral' : 'danger'}
                          >
                            {item.status === 'resolved' ? 'Résolue' : item.status === 'investigating' ? 'En cours' : item.status === 'dismissed' ? 'Ignorée' : 'Ouverte'}
                          </Badge>
                          <button
                            onClick={() => setSelectedAnomaly(item)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#172554] hover:border-[#3B82F6]"
                          >
                            Examiner
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </ClientSection>
          ))}
        </div>

        {/* Detailed Investigation Panel */}
        {activeSelection && (
          <Card className="xl:col-span-5 border-[#7C3AED]/25 space-y-4 xl:sticky xl:top-4 xl:self-start">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#7C3AED]">
                    {activeSelection.id}
                  </span>
                  {renderRiskBadge(activeSelection.riskLevel, activeSelection.riskScore)}
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-[#0F172A]">
                  {activeSelection.type}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {activeSelection.supplier} · {activeSelection.client}
                </p>
              </div>
              <button
                onClick={() => setSelectedAnomaly(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Fermer le panneau"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="font-semibold text-[#0F172A] mb-1">
                  {t.anomalies.description}
                </p>
                <p className="text-[#64748B] leading-relaxed">{activeSelection.description}</p>
              </div>

              {/* Detected vs Expected Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#DC2626]/20 bg-[#DC2626]/[0.03] p-3">
                  <p className="text-[11px] font-semibold text-[#DC2626] mb-1.5">
                    {t.anomalies.detectedValues}
                  </p>
                  <ul className="space-y-1">
                    {activeSelection.detectedValues.map((v, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span className="text-[#64748B]">{v.label}</span>
                        <span className="font-semibold text-[#0F172A] text-end">{v.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#16A34A]/20 bg-[#16A34A]/[0.03] p-3">
                  <p className="text-[11px] font-semibold text-[#16A34A] mb-1.5">
                    {t.anomalies.expectedValues}
                  </p>
                  <ul className="space-y-1">
                    {activeSelection.expectedValues.map((v, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span className="text-[#64748B]">{v.label}</span>
                        <span className="font-semibold text-[#0F172A] text-end">{v.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Explainable AI Section */}
              <div className="rounded-xl border border-[#7C3AED]/20 bg-[#7C3AED]/[0.04] p-3.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#7C3AED] mb-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.anomalies.aiExplanation}</span>
                </div>
                <p className="text-[#0F172A] leading-relaxed">{activeSelection.aiExplanation}</p>
              </div>

              {/* Related Docs & Transactions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#0F172A] mb-1">
                    {t.anomalies.relatedDocs}
                  </p>
                  {activeSelection.relatedDocuments.map((doc, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[11px] text-[#3B82F6] truncate">
                      <FileText className="h-3 w-3 shrink-0" />
                      <span className="truncate">{doc}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#0F172A] mb-1">
                    {t.anomalies.relatedTx}
                  </p>
                  {activeSelection.relatedTransactions.map((tx, idx) => (
                    <p key={idx} className="text-[11px] font-mono text-[#64748B] truncate">
                      {tx}
                    </p>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-[11px] font-semibold text-[#172554]">
                  {t.anomalies.recommendedAction}
                </p>
                <p className="mt-0.5 text-xs text-[#0F172A]">{activeSelection.recommendedAction}</p>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2">
              <button
                onClick={() => handleGenerateReport(activeSelection)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#172554] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>{t.anomalies.generateReport}</span>
              </button>
              {activeSelection.status === 'resolved' || activeSelection.status === 'dismissed' ? (
                // Decided: the buttons become the decision itself (no second click possible).
                <div
                  role="status"
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                    activeSelection.status === 'resolved'
                      ? 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D]'
                      : 'border-slate-200 bg-slate-100 text-[#475569]'
                  }`}
                >
                  {activeSelection.status === 'resolved' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  <span>
                    {activeSelection.status === 'resolved' ? 'Résolue' : 'Ignorée'}
                    {activeSelection.decidedBy ? ` par ${activeSelection.decidedBy}` : ''}
                    {activeSelection.decidedAt ? ` · ${activeSelection.decidedAt.slice(0, 16).replace('T', ' ')}` : ''}
                  </span>
                </div>
              ) : (
                <>
                  <button
                    onClick={() => updateAnomalyStatus(activeSelection.id, 'resolved')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 px-4 py-2.5 text-xs font-semibold text-[#15803D] hover:bg-[#16A34A]/15 transition-colors"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.anomalies.markResolved}</span>
                  </button>
                  {activeSelection.status === 'investigating' ? (
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                      En investigation
                    </span>
                  ) : (
                    <button
                      onClick={() => updateAnomalyStatus(activeSelection.id, 'investigating')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
                    >
                      <span>Examiner</span>
                    </button>
                  )}
                  <button
                    onClick={() => updateAnomalyStatus(activeSelection.id, 'dismissed')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-[#64748B] hover:bg-slate-100 transition-colors"
                  >
                    <span>Ignorer</span>
                  </button>
                </>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};
