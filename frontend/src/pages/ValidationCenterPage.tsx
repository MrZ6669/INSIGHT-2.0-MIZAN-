import React, { useMemo, useState } from 'react';
import { ClientChip, ClientFolderBar, ClientSection, clientColor, groupByClient, useClientFolder } from '../components/ui/ClientFolderBar';

// What the human is asked to approve (display only; the gate on the server decides what each kind does).
const KIND_LABELS: Record<string, string> = {
  client_message: 'Message au client',
  reminder: 'Relance pièces manquantes',
  einvoice_advice: 'Conseil e-facturation',
  export: 'Export comptable',
  master_data_change: 'Changement de données',
  close_file: 'Clôture de dossier',
};
const cid = (v: { clientId?: string | null; client: string }) => v.clientId || v.client;
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  FileText,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';
import { Modal } from '../components/ui/Modal';
import type { ValidationStatus } from '../types';

export const ValidationCenterPage: React.FC = () => {
  const { t, language, currentUser, validations: all_validations, handleValidationDecision } = useApp();
  const folder = useClientFolder();
  const validations = folder.filter(all_validations);

  const [selectedId, setSelectedId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | ValidationStatus>('all');
  const [actionModal, setActionModal] = useState<{
    id: string;
    type: 'rejected' | 'changes_requested';
  } | null>(null);
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    return validations.filter((v) => statusFilter === 'all' || v.status === statusFilter);
  }, [validations, statusFilter]);

  // Default: the first card as displayed (client sections in order), preferring one still to approve.
  const firstShown = groupByClient(filtered, (v) => ({ id: cid(v), name: v.client })).flatMap((g) => g.items);
  const selectedItem =
    filtered.find((v) => v.id === selectedId) ||
    firstShown.find((v) => v.status === 'pending') ||
    firstShown[0];

  const pendingCount = validations.filter((v) => v.status === 'pending').length;
  const approvedCount = validations.filter((v) => v.status === 'approved').length;

  const submitModalAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    handleValidationDecision(actionModal.id, actionModal.type, note.trim() || undefined);
    setActionModal(null);
    setNote('');
  };

  const renderStatusBadge = (status: ValidationStatus) => {
    if (status === 'approved') return <Badge variant="success">Approuvée</Badge>;
    if (status === 'rejected') return <Badge variant="danger">Rejetée</Badge>;
    if (status === 'changes_requested')
      return <Badge variant="warning">Modifications demandées</Badge>;
    return <Badge variant="violet">En attente</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <ClientFolderBar items={all_validations} folder={folder} flag={(v) => (v as { status?: string }).status === 'pending'} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.validation.title}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.validation.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Badge variant="violet">{pendingCount} en attente</Badge>
          <Badge variant="success">{approvedCount} approuvée(s)</Badge>
        </div>
      </div>

      {/* Mandatory Human-in-the-loop Governance Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#172554]/20 bg-[#172554]/[0.04] px-4 py-3 text-xs text-[#172554]">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#172554]" />
        <span className="font-medium leading-relaxed">{t.validation.humanInLoopNotice}</span>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: t.common.all },
            { id: 'pending', label: 'En attente' },
            { id: 'approved', label: 'Approuvées' },
            { id: 'changes_requested', label: 'Modifications' },
            { id: 'rejected', label: 'Rejetées' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === tab.id
                ? 'bg-[#172554] text-white'
                : 'bg-white border border-slate-200 text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Split: Validation Queue + Decision Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Queue */}
        <Card padding="none" className="xl:col-span-6 overflow-hidden bg-[#F8FAFC]">
          <div className="max-h-[760px] space-y-3 overflow-y-auto p-3">
            {filtered.length === 0 && (
              <p className="p-4 text-center text-xs text-[#64748B]">Aucun élément pour ce filtre.</p>
            )}
            {groupByClient(filtered, (v) => ({ id: cid(v), name: v.client })).map((group) => (
              <ClientSection
                key={group.id}
                id={group.id}
                name={group.name}
                count={group.items.length}
                flagged={group.items.filter((v) => v.status === 'pending').length}
                flaggedLabel="à valider"
              >
                <div className="space-y-2.5">
                  {group.items.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    const kind = (item as typeof item & { kind?: string }).kind ?? '';
                    return (
                      <button
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full rounded-xl border bg-white p-3.5 text-start text-xs transition-all hover:shadow-md ${
                          isSelected ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/20' : 'border-slate-200'
                        }`}
                        style={{ borderInlineStart: `4px solid ${clientColor(cid(item))}` }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <ClientChip id={cid(item)} name={item.client} />
                          {renderStatusBadge(item.status)}
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#172554]/[0.06] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#172554]">
                            {KIND_LABELS[kind] ?? kind}
                          </span>
                          <AgentBadge agentId={item.agent} lang={language} />
                        </div>
                        <p className="mt-2 text-sm font-semibold text-[#0F172A] line-clamp-1">{item.pendingAction}</p>
                        {item.aiRecommendation && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#64748B]">{item.aiRecommendation}</p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-[#64748B]">
                          <span className="font-mono truncate max-w-[55%]">{item.relatedDocument || '—'}</span>
                          <div className="flex items-center gap-2">
                            <Badge variant={item.priority === 'urgent' ? 'danger' : item.priority === 'high' ? 'warning' : 'neutral'}>
                              {item.priority === 'urgent' ? 'Urgent' : item.priority === 'high' ? 'Haute' : 'Normale'}
                            </Badge>
                            <span className="tabular-nums">{item.date}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </ClientSection>
            ))}
          </div>
        </Card>

        {/* Detail & Human Decision Panel */}
        <Card className="xl:col-span-6 space-y-4 xl:sticky xl:top-4 xl:self-start">
          {selectedItem ? (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#7C3AED]">
                      {selectedItem.id}
                    </span>
                    <AgentBadge agentId={selectedItem.agent} lang={language} />
                    {renderStatusBadge(selectedItem.status)}
                  </div>
                  <h2 className="mt-2 text-base font-semibold text-[#0F172A]">
                    {selectedItem.pendingAction}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {selectedItem.client} · Document :{' '}
                    <span className="font-mono text-[#0F172A]">{selectedItem.relatedDocument}</span>
                  </p>
                </div>
                <span className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0F172A] tabular-nums shrink-0">
                  {selectedItem.confidence}%
                </span>
              </div>

              {/* AI Recommendation */}
              <div className="rounded-xl border border-[#3B82F6]/25 bg-[#3B82F6]/[0.04] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#172554] mb-1">
                  <Sparkles className="h-3.5 w-3.5 text-[#3B82F6]" />
                  <span>{t.validation.aiRecommendation}</span>
                </div>
                <p className="text-xs font-medium text-[#0F172A]">
                  {selectedItem.aiRecommendation}
                </p>
              </div>

              {/* Extracted Data */}
              <div>
                <p className="text-xs font-semibold text-[#0F172A] mb-2">
                  {t.validation.extractedData}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {selectedItem.extractedData.map((d, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <p className="text-[11px] text-[#64748B]">{d.label}</p>
                      <p className="font-semibold text-[#0F172A] mt-0.5">{d.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Evidence Used */}
              <div className="text-xs">
                <p className="font-semibold text-[#0F172A] mb-1.5">
                  {t.validation.evidenceUsed}
                </p>
                <ul className="space-y-1.5 text-[#64748B]">
                  {selectedItem.evidenceUsed.map((ev, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <FileText className="h-3.5 w-3.5 text-[#3B82F6] shrink-0 mt-0.5" />
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Explanation */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <p className="font-semibold text-[#0F172A] mb-1">{t.validation.explanation}</p>
                <p className="text-[#64748B] leading-relaxed">{selectedItem.explanation}</p>
              </div>

              {/* Potential Risks */}
              <div className="rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/[0.04] p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-[#B45309] mb-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{t.validation.potentialRisks}</span>
                </div>
                <ul className="space-y-1 text-[#0F172A]">
                  {selectedItem.potentialRisks.map((risk, i) => (
                    <li key={i}>• {risk}</li>
                  ))}
                </ul>
              </div>

              {selectedItem.reviewerNote && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    Note de {currentUser?.name || ''} :
                  </span>{' '}
                  <span className="text-[#64748B]">{selectedItem.reviewerNote}</span>
                </div>
              )}

              {/* 3 Human Approval Actions */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                <button
                  disabled={selectedItem.status !== 'pending'}
                  onClick={() => handleValidationDecision(selectedItem.id, 'approved')}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-45 disabled:cursor-not-allowed shadow-sm transition-colors"
                >
                  <Check className="h-4 w-4" />
                  <span>{t.validation.approve}</span>
                </button>

                <button
                  disabled={selectedItem.status !== 'pending'}
                  onClick={() =>
                    setActionModal({ id: selectedItem.id, type: 'changes_requested' })
                  }
                  className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-2.5 text-xs font-semibold text-[#B45309] hover:bg-[#F59E0B]/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{t.validation.requestChanges}</span>
                </button>

                <button
                  disabled={selectedItem.status !== 'pending'}
                  onClick={() => setActionModal({ id: selectedItem.id, type: 'rejected' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-[#DC2626] hover:bg-rose-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <X className="h-4 w-4" />
                  <span>{t.validation.reject}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-[#64748B]">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#16A34A] mb-2" />
              Sélectionnez une action dans la file pour l’examiner.
            </div>
          )}
        </Card>
      </div>

      {/* Reject / Request Modifications Modal */}
      <Modal
        open={Boolean(actionModal)}
        onClose={() => {
          setActionModal(null);
          setNote('');
        }}
        title={
          actionModal?.type === 'rejected'
            ? "Confirmer le rejet de l'action"
            : 'Demander des modifications'
        }
        subtitle="Votre commentaire sera enregistré dans le journal d’audit chronologique."
      >
        <form onSubmit={submitModalAction} className="space-y-4">
          <textarea
            rows={3}
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              actionModal?.type === 'rejected'
                ? 'Motif du rejet (ex: facture non conforme, justificatif insuffisant)...'
                : 'Précisez les corrections attendues avant validation...'
            }
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setActionModal(null);
                setNote('');
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#64748B]"
            >
              {t.documents.cancel}
            </button>
            <button
              type="submit"
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                actionModal?.type === 'rejected'
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'bg-[#172554] hover:bg-[#1E3A8A]'
              }`}
            >
              Confirmer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
