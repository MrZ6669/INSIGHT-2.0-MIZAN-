import React, { useMemo, useRef, useState } from 'react';
import { ClientFolderBar, useClientFolder } from '../components/ui/ClientFolderBar';
import {
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FileText,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';
import { Modal } from '../components/ui/Modal';
import { formatTND } from '../utils/formatters';
import { api, form } from '../api';
import type { BankTransaction, ReconciliationStatus } from '../types';

export const ReconciliationPage: React.FC = () => {
  const {
    t,
    language,
    transactions: all_transactions,
    handleReconciliationAction,
    addToast,
    clientCompanies,
    refresh,
  } = useApp();
  const folder = useClientFolder();
  const transactions = folder.filter(all_transactions);

  const [selectedTxId, setSelectedTxId] = useState<string>(transactions[1]?.id || transactions[0]?.id || '');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReconciliationStatus>('all');
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d'>('30d');
  const [sortAsc, setSortAsc] = useState(false);
  const [detailModalTx, setDetailModalTx] = useState<BankTransaction | null>(null);

  const statementInputRef = useRef<HTMLInputElement>(null);
  const invoicesInputRef = useRef<HTMLInputElement>(null);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
        if (dateRange === '7d' && tx.date < '2026-11-29') return false;
        if (!q) return true;
        return (
          tx.description.toLowerCase().includes(q) ||
          tx.bankReference.toLowerCase().includes(q) ||
          tx.client.toLowerCase().includes(q) ||
          (tx.relatedInvoiceNumber || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (sortAsc ? a.amount - b.amount : b.amount - a.amount));
  }, [transactions, statusFilter, dateRange, search, sortAsc]);

  const selectedTx =
    transactions.find((tx) => tx.id === selectedTxId) || filteredTx[0] || transactions[0];

  const matchedCount = transactions.filter((tx) => tx.status === 'matched').length;
  const potentialCount = transactions.filter((tx) => tx.status === 'potential_match').length;
  const unmatchedCount = transactions.filter((tx) => tx.status === 'unmatched').length;

  // Real imports: the bank CSV is parsed and matched by the server; invoices go to the agent.
  const [pickedClientId, setImportClientId] = useState('');
  const importClientId = pickedClientId || folder.clientId;
  const handleUploadStatement = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!importClientId) {
      addToast({ type: 'error', title: 'Choisissez le client du relevé' });
      return;
    }
    const fd = form({ client_id: importClientId }, []);
    fd.append('file', files[0]);
    api<{ imported: number }>('/workspace/bank/import', { method: 'POST', body: fd })
      .then((r) => {
        addToast({ type: 'success', title: 'Relevé bancaire importé', description: `${r.imported} mouvement(s)` });
        return refresh();
      })
      .catch((e: Error) => addToast({ type: 'error', title: 'Import refusé', description: e.message }));
  };

  const handleUploadInvoices = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    api('/requests', { method: 'POST', body: form({ text: 'Factures pour rapprochement bancaire', client_id: importClientId || null, channel: 'form' }, Array.from(files)) })
      .then(() => {
        addToast({ type: 'success', title: `${files.length} facture(s) envoyée(s) à l’agent` });
        return refresh();
      })
      .catch((e: Error) => addToast({ type: 'error', title: 'Envoi refusé', description: e.message }));
  };


  const renderStatusBadge = (status: ReconciliationStatus) => {
    if (status === 'matched') {
      return <Badge variant="success">{t.reconciliation.statusMatched}</Badge>;
    }
    if (status === 'potential_match') {
      return <Badge variant="warning">{t.reconciliation.statusPotential}</Badge>;
    }
    return <Badge variant="danger">{t.reconciliation.statusUnmatched}</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <ClientFolderBar items={all_transactions} folder={folder} flag={(x) => (x as { status?: string }).status === 'unmatched'} />
      {/* Header & Upload Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {t.reconciliation.title}
            </h1>
            <AgentBadge agentId="reconciliation" lang={language} />
          </div>
          <p className="text-sm text-[#64748B] mt-1">{t.reconciliation.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={importClientId}
            onChange={(e) => setImportClientId(e.target.value)}
            aria-label="Client"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A]"
          >
            <option value="">Client…</option>
            {clientCompanies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input
            ref={statementInputRef}
            type="file"
            accept=".csv,.txt"
            className="hidden"
            onChange={(e) => handleUploadStatement(e.target.files)}
          />
          <input
            ref={invoicesInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg"
            className="hidden"
            onChange={(e) => handleUploadInvoices(e.target.files)}
          />
          <button
            onClick={() => statementInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t.reconciliation.uploadStatement}</span>
          </button>
          <button
            onClick={() => invoicesInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] shadow-sm transition-colors"
          >
            <Upload className="h-4 w-4 text-[#3B82F6]" />
            <span>{t.reconciliation.uploadInvoices}</span>
          </button>
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.reconciliation.matchedCard}</p>
            <p className="mt-1 text-2xl font-semibold text-[#16A34A] tabular-nums">
              {matchedCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.reconciliation.pendingCard}</p>
            <p className="mt-1 text-2xl font-semibold text-[#F59E0B] tabular-nums">
              {potentialCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t.reconciliation.unmatchedCard}</p>
            <p className="mt-1 text-2xl font-semibold text-[#DC2626] tabular-nums">
              {unmatchedCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center">
            <FileText className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {/* Filters Bar */}
      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher fournisseur, référence..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
            {(
              [
                { id: 'all', label: t.common.all },
                { id: 'matched', label: t.reconciliation.statusMatched },
                { id: 'potential_match', label: t.reconciliation.statusPotential },
                { id: 'unmatched', label: t.reconciliation.statusUnmatched },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  statusFilter === f.id
                    ? 'bg-white text-[#172554] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A]">
            <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as 'all' | '7d' | '30d')}
              className="bg-transparent font-medium focus:outline-none"
            >
              <option value="7d">7 derniers jours</option>
              <option value="30d">30 derniers jours</option>
              <option value="all">Tout l’exercice</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Main Split: Transactions Table + AI Matching Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card padding="none" className="xl:col-span-8 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3 text-start">{t.common.date}</th>
                  <th className="px-4 py-3 text-start">Réf. Bancaire</th>
                  <th className="px-4 py-3 text-start">Libellé</th>
                  <th className="px-4 py-3 text-end">
                    <button
                      onClick={() => setSortAsc(!sortAsc)}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A]"
                    >
                      <span>{t.common.amount}</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-start">Facture liée</th>
                  <th className="px-4 py-3 text-center">Confiance</th>
                  <th className="px-4 py-3 text-start">{t.common.status}</th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTx.map((tx) => {
                  const isSelected = selectedTx?.id === tx.id;
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTxId(tx.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#3B82F6]/[0.06]' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-[#64748B] tabular-nums">
                        {tx.date}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-[#0F172A]">
                        {tx.bankReference}
                      </td>
                      <td className="px-4 py-3 min-w-[190px]">
                        <p className="font-semibold text-[#0F172A]">{tx.description}</p>
                        <p className="text-[11px] text-[#64748B]">{tx.client}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-end font-semibold text-[#0F172A] tabular-nums">
                        {tx.type === 'credit' ? '+' : '-'}
                        {formatTND(tx.amount, language)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-[#172554]">
                        {tx.relatedInvoiceNumber || tx.suggestion?.invoiceNumber || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-center">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#0F172A] tabular-nums">
                          {tx.matchingConfidence}%
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{renderStatusBadge(tx.status)}</td>
                      <td
                        className="px-4 py-3 whitespace-nowrap text-end"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          {!tx.reviewed && tx.suggestion && (
                            <button
                              onClick={() => handleReconciliationAction(tx.id, 'confirm')}
                              title={t.reconciliation.confirmMatch}
                              className="rounded-lg p-1.5 text-[#16A34A] hover:bg-[#16A34A]/10"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => setDetailModalTx(tx)}
                            title={t.reconciliation.openDetails}
                            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Right: AI Matching Panel */}
        <Card className="xl:col-span-4 flex flex-col justify-between border-[#3B82F6]/20">
          {selectedTx ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3B82F6]">
                    {t.reconciliation.aiMatchingPanel}
                  </span>
                  {renderStatusBadge(selectedTx.status)}
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-[#0F172A]">
                  {selectedTx.description}
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {selectedTx.bankName} · {selectedTx.bankReference} ·{' '}
                  <strong className="text-[#0F172A] tabular-nums">
                    {formatTND(selectedTx.amount, language)}
                  </strong>
                </p>
              </div>

              {selectedTx.suggestion && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#64748B]">
                        {t.reconciliation.suggestedInvoice}
                      </span>
                      <span className="rounded-full bg-[#172554] px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                        {t.reconciliation.matchingScore} : {selectedTx.matchingConfidence}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#172554] font-mono">
                      {selectedTx.suggestion.invoiceNumber}
                    </p>
                    <p className="text-xs text-[#64748B]">{selectedTx.suggestion.supplier}</p>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                      <span className="text-[#64748B]">{t.reconciliation.amountComparison}</span>
                      <span className="font-semibold text-[#0F172A] tabular-nums">
                        {selectedTx.suggestion.amountDiff === 0
                          ? 'Écart 0,000 TND (Exact)'
                          : `Écart ${formatTND(selectedTx.suggestion.amountDiff, language)}`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                      <span className="text-[#64748B]">{t.reconciliation.dateComparison}</span>
                      <span className="font-semibold text-[#0F172A]">
                        {selectedTx.suggestion.invoiceDate !== '-'
                          ? `+${selectedTx.suggestion.dateDiffDays} jours`
                          : 'Non disponible'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                      <span className="text-[#64748B]">{t.reconciliation.supplierComparison}</span>
                      <span className="font-semibold text-[#0F172A] tabular-nums">
                        {selectedTx.suggestion.supplierSimilarity}% similarité
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#3B82F6]/15 bg-[#3B82F6]/[0.04] p-3 text-xs">
                    <p className="font-semibold text-[#172554] mb-1">
                      {t.reconciliation.explanation}
                    </p>
                    <p className="text-[#64748B] leading-relaxed">
                      {selectedTx.suggestion.explanation}
                    </p>
                  </div>
                </div>
              )}

              {selectedTx.reviewed ? (
                // Decided: show the decision instead of the buttons; it can be undone, not repeated.
                <div className="pt-2 space-y-2">
                  <div
                    role="status"
                    className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                      selectedTx.decision === 'rejected'
                        ? 'border-rose-200 bg-rose-50 text-[#DC2626]'
                        : selectedTx.decision === 'reviewed'
                        ? 'border-slate-200 bg-slate-100 text-[#475569]'
                        : 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D]'
                    }`}
                  >
                    {selectedTx.decision === 'rejected' ? (
                      <X className="h-4 w-4" />
                    ) : selectedTx.decision === 'reviewed' ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    <span>
                      {selectedTx.decision === 'rejected'
                        ? 'Suggestion rejetée'
                        : selectedTx.decision === 'reviewed'
                        ? 'Marquée comme vérifiée'
                        : `Rapprochement confirmé${selectedTx.relatedInvoiceNumber ? ` · ${selectedTx.relatedInvoiceNumber}` : ''}`}
                      {selectedTx.decidedAt ? ` · ${selectedTx.decidedAt.slice(0, 16).replace('T', ' ')}` : ''}
                    </span>
                  </div>
                  <button
                    onClick={() => handleReconciliationAction(selectedTx.id, 'reopen')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-50 transition-colors"
                  >
                    Annuler la décision
                  </button>
                </div>
              ) : (
              <div className="pt-2 space-y-2">
                <button
                  disabled={!selectedTx.suggestion}
                  title={selectedTx.suggestion ? undefined : 'Aucune facture proposée pour cette ligne'}
                  onClick={() => handleReconciliationAction(selectedTx.id, 'confirm')}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <Check className="h-4 w-4" />
                  <span>{t.reconciliation.confirmMatch}</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleReconciliationAction(selectedTx.id, 'reject')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-rose-100 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{t.reconciliation.rejectSuggestion}</span>
                  </button>
                  <button
                    onClick={() => handleReconciliationAction(selectedTx.id, 'review')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t.reconciliation.markReviewed}</span>
                  </button>
                </div>
              </div>
              )}
            </div>
          ) : null}
        </Card>
      </div>

      {/* Transaction Detail Modal */}
      <Modal
        open={Boolean(detailModalTx)}
        onClose={() => setDetailModalTx(null)}
        title={detailModalTx ? `Détails — ${detailModalTx.bankReference}` : ''}
        subtitle={detailModalTx?.client}
      >
        {detailModalTx && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Banque</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{detailModalTx.bankName}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Montant</p>
                <p className="font-semibold text-[#0F172A] mt-0.5 tabular-nums">
                  {formatTND(detailModalTx.amount, language)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Date d’opération</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{detailModalTx.date}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Statut</p>
                <div className="mt-1">{renderStatusBadge(detailModalTx.status)}</div>
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5 border border-slate-200/70">
              <p className="font-semibold text-[#0F172A] mb-1">Justification IA</p>
              <p className="text-[#64748B] leading-relaxed">
                {detailModalTx.suggestion?.explanation}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
