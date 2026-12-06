import React, { useMemo, useState } from 'react';
import { ClientChip, ClientFolderBar, ClientSection, clientColor, groupByClient, useClientFolder } from '../components/ui/ClientFolderBar';
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Mail,
  Plus,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';
import type { ClientRequestStatus } from '../types';

const STATUS_LABELS: Record<ClientRequestStatus, string> = {
  received: 'Reçue',
  processing: 'En traitement',
  waiting_documents: 'Attente de pièces',
  waiting_validation: 'Attente validation',
  completed: 'Clôturée',
};

export const ClientRequestsPage: React.FC = () => {
  const {
    t,
    language,
    currentUser,
    clientRequests: all_clientRequests,
    setClientRequests,
    clientCompanies,
    clientMessages,
    requestMissingDocumentFromClient,
    sendClientMessage,
    markClientMessagesRead,
    addToast,
    logActivity,
  } = useApp();
  const folder = useClientFolder();
  const clientRequests = folder.filter(all_clientRequests);

  const [selectedId, setSelectedId] = useState<string>(clientRequests[0]?.id || '');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientRequestStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftOverrides, setDraftOverrides] = useState<Record<string, string>>({});
  const [missingFormOpen, setMissingFormOpen] = useState(false);
  const [missingDocName, setMissingDocName] = useState('');
  const [missingReason, setMissingReason] = useState('');
  const [missingDeadline, setMissingDeadline] = useState('2026-12-15');

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clientRequests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q)
      );
    });
  }, [clientRequests, statusFilter, searchQuery]);

  const selectedRequest =
    clientRequests.find((r) => r.id === selectedId) || filteredRequests[0] || clientRequests[0];

  const currentDraft = selectedRequest
    ? draftOverrides[selectedRequest.id] ?? selectedRequest.suggestedResponse
    : '';

  const handleDraftMissingDocs = () => {
    if (!selectedRequest) return;
    const missingList =
      selectedRequest.missingDocuments.length > 0
        ? selectedRequest.missingDocuments.map((d, i) => `${i + 1}. ${d}`).join('\n')
        : '• Aucun document manquant identifié.';

    const actorName = currentUser?.name || '';
    const generated = `Bonjour,\n\nSuite à l’examen de votre dossier « ${selectedRequest.subject} », notre équipe vous prie de bien vouloir nous transmettre les pièces justificatives manquantes ci-dessous :\n\n${missingList}\n\nVous pouvez les déposer directement dans votre espace MIZAN AI ou répondre à cet e-mail.\n\nBien cordialement,\n${actorName} — Cabinet MIZAN AI`;

    setDraftOverrides((prev) => ({ ...prev, [selectedRequest.id]: generated }));
    addToast({
      type: 'info',
      title: 'Brouillon généré par Assistant Agent',
      description: 'Le message de relance pour pièces manquantes est prêt à relire.',
    });
  };

  const handleSendDraft = () => {
    if (!selectedRequest) return;
    const actorName = currentUser?.name || '';
    const nextStatus: ClientRequestStatus =
      selectedRequest.missingDocuments.length > 0 ? 'waiting_documents' : 'completed';
    setClientRequests((prev) =>
      prev.map((r) =>
        r.id === selectedRequest.id
          ? {
              ...r,
              draftSent: true,
              status: nextStatus,
              suggestedResponse: currentDraft,
              timeline: r.timeline?.map((step) => {
                if (step.stepKey === 'accountant_review') {
                  return { ...step, status: 'completed', date: new Date().toISOString().slice(0, 10) };
                }
                if (nextStatus === 'completed' && (step.stepKey === 'validation_completed' || step.stepKey === 'completed')) {
                  return { ...step, status: 'completed', date: new Date().toISOString().slice(0, 10) };
                }
                return step;
              }),
            }
          : r
      )
    );
    logActivity({
      actorType: 'user',
      actorName,
      agentId: 'assistant',
      action: `Réponse envoyée à ${selectedRequest.clientName}`,
      relatedDocument: selectedRequest.id,
      client: selectedRequest.clientName,
      result:
        selectedRequest.missingDocuments.length > 0
          ? `Relance envoyée (${selectedRequest.missingDocuments.length} pièce(s) demandée(s))`
          : 'Demande traitée et clôturée',
      approvalStatus: 'approved',
    });

    const companyId =
      selectedRequest.clientId ||
      clientCompanies.find((c) => c.name === selectedRequest.clientName)?.id ||
      'comp-carthage';

    sendClientMessage({
      clientId: companyId,
      content: currentDraft,
      senderRole: 'accountant',
      requestId: selectedRequest.id,
    });
  };

  const handleRequestMissingDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || !missingDocName.trim()) return;
    requestMissingDocumentFromClient({
      requestId: selectedRequest.id,
      documentName: missingDocName,
      reason:
        missingReason.trim() || 'Pièce justificative requise pour finaliser votre dossier.',
      deadline: missingDeadline || undefined,
    });
    setMissingDocName('');
    setMissingReason('');
    setMissingFormOpen(false);
  };

  const selectedCompanyId = selectedRequest
    ? selectedRequest.clientId ||
      clientCompanies.find((c) => c.name === selectedRequest.clientName)?.id
    : undefined;

  const relatedMessages = selectedCompanyId
    ? clientMessages.filter((m) => m.clientId === selectedCompanyId).slice(-3)
    : [];

  const renderStatusBadge = (status: ClientRequestStatus) => {
    const variant =
      status === 'completed'
        ? 'success'
        : status === 'waiting_documents'
        ? 'warning'
        : status === 'waiting_validation'
        ? 'violet'
        : status === 'processing'
        ? 'primary'
        : 'neutral';
    return <Badge variant={variant}>{STATUS_LABELS[status]}</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <ClientFolderBar items={all_clientRequests} folder={folder} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {t.requests.title}
            </h1>
            <AgentBadge agentId="assistant" lang={language} />
          </div>
          <p className="text-sm text-[#64748B] mt-1">{t.requests.subtitle}</p>
        </div>

        {/* Search & Status filter pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher client, sujet..."
              className="rounded-xl border border-slate-200 bg-white py-1.5 ps-8 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
          {(['all', 'received', 'processing', 'waiting_documents', 'waiting_validation', 'completed'] as const).map(
            (st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-[#172554] text-white'
                    : 'bg-white border border-slate-200 text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {st === 'all' ? t.common.all : STATUS_LABELS[st]}
              </button>
            )
          )}
        </div>
      </div>

      {/* Inbox Split Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Inbox List */}
        <Card padding="none" className="lg:col-span-5 overflow-hidden bg-[#F8FAFC]">
          <div className="max-h-[760px] space-y-3 overflow-y-auto p-3">
            {filteredRequests.length === 0 && (
              <p className="p-4 text-center text-xs text-[#64748B]">Aucune demande pour ce filtre.</p>
            )}
            {groupByClient(filteredRequests, (r) => ({ id: r.clientId || r.clientName, name: r.clientName })).map((group) => (
              <ClientSection
                key={group.id}
                id={group.id}
                name={group.name}
                count={group.items.length}
                flagged={group.items.filter((r) => r.status === 'waiting_validation' || r.priority === 'urgent').length}
                flaggedLabel="à traiter"
              >
                <div className="space-y-2.5">
                  {group.items.map((req) => {
              const isSelected = selectedRequest?.id === req.id;
                          return (
                            <button
                              key={req.id}
                              onClick={() => {
                                setSelectedId(req.id);
                                const cid =
                                  req.clientId || clientCompanies.find((c) => c.name === req.clientName)?.id;
                                if (cid) markClientMessagesRead(cid, 'accountant');
                              }}
                              className={`w-full rounded-xl border bg-white p-3.5 text-start transition-all hover:shadow-md ${
                                isSelected ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/20' : 'border-slate-200'
                              }`}
                              style={{ borderInlineStart: `4px solid ${clientColor(req.clientId || req.clientName)}` }}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <ClientChip id={req.clientId || req.clientName} name={req.clientName} />
                                <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">
                                  {req.dateReceived}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-[#0F172A] line-clamp-1">
                                {req.subject}
                              </p>
                              <p className="text-[11px] text-[#64748B] mt-1 line-clamp-2">
                                {req.originalMessage}
                              </p>
                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  {renderStatusBadge(req.status)}
                                  <Badge
                                    variant={
                                      req.priority === 'urgent'
                                        ? 'danger'
                                        : req.priority === 'high'
                                        ? 'warning'
                                        : 'neutral'
                                    }
                                  >
                                    {req.priority === 'urgent'
                                      ? 'Urgent'
                                      : req.priority === 'high'
                                      ? 'Haute'
                                      : req.priority === 'normal'
                                      ? 'Normale'
                                      : 'Basse'}
                                  </Badge>
                                </div>
                                <span className="text-[10px] font-medium text-slate-400">{req.category}</span>
                              </div>
                            </button>
                          );
                  })}
                </div>
              </ClientSection>
            ))}
          </div>
        </Card>

        {/* Right Request Details Panel */}
        <Card className="lg:col-span-7 space-y-5">
          {selectedRequest ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#3B82F6]">
                      {selectedRequest.id}
                    </span>
                    <span className="text-xs text-[#64748B]">· {selectedRequest.category}</span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-[#0F172A]">
                    {selectedRequest.subject}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {selectedRequest.clientName} ({selectedRequest.contactEmail}) · Reçu le{' '}
                    {selectedRequest.dateReceived}
                  </p>
                </div>
                {renderStatusBadge(selectedRequest.status)}
              </div>

              {/* Original Client Message */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] mb-1.5">
                  <Mail className="h-4 w-4 text-[#64748B]" />
                  <span>{t.requests.originalMessage}</span>
                </div>
                <p className="text-xs text-[#0F172A] leading-relaxed">
                  {selectedRequest.originalMessage}
                </p>
              </div>

              {/* AI Interpretation */}
              <div className="rounded-xl border border-[#7C3AED]/20 bg-[#7C3AED]/[0.04] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7C3AED] mb-1.5">
                  <Sparkles className="h-4 w-4" />
                  <span>{t.requests.aiInterpretation}</span>
                </div>
                <p className="text-xs text-[#0F172A] leading-relaxed">
                  {selectedRequest.aiInterpretation}
                </p>
              </div>

              {/* Required / Received / Missing Docs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="font-semibold text-[#0F172A] mb-2">{t.requests.requiredDocs}</p>
                  <ul className="space-y-1 text-[#64748B]">
                    {selectedRequest.requiredDocuments.map((d, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <FileCheck2 className="h-3.5 w-3.5 text-[#3B82F6] shrink-0 mt-0.5" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#16A34A]/20 bg-[#16A34A]/[0.03] p-3">
                  <p className="font-semibold text-[#15803D] mb-2">{t.requests.receivedDocs}</p>
                  <ul className="space-y-1 text-[#0F172A]">
                    {selectedRequest.receivedDocuments.map((d, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/[0.04] p-3">
                  <p className="font-semibold text-[#B45309] mb-2">{t.requests.missingDocs}</p>
                  {selectedRequest.missingDocuments.length === 0 ? (
                    <p className="text-[#16A34A]">Dossier complet.</p>
                  ) : (
                    <ul className="space-y-1 text-[#B45309]">
                      {selectedRequest.missingDocuments.map((d, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => setMissingFormOpen((prev) => !prev)}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#172554] hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Demander une pièce au client</span>
                  </button>
                </div>
              </div>

              {missingFormOpen && (
                <form
                  onSubmit={handleRequestMissingDoc}
                  className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/[0.04] p-3.5 space-y-2.5 text-xs"
                >
                  <p className="font-semibold text-[#0F172A]">
                    Nouvelle demande de pièce manquante (synchronisée Portail Client)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={missingDocName}
                      onChange={(e) => setMissingDocName(e.target.value)}
                      placeholder="Nom de la pièce (ex : Facture d’électricité Décembre)"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#3B82F6] focus:outline-none"
                    />
                    <input
                      type="date"
                      value={missingDeadline}
                      onChange={(e) => setMissingDeadline(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={missingReason}
                    onChange={(e) => setMissingReason(e.target.value)}
                    placeholder="Motif comptable ou fiscal..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#3B82F6] focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setMissingFormOpen(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#64748B]"
                    >
                      {t.documents.cancel}
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#172554] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1E3A8A]"
                    >
                      Envoyer au Portail Client
                    </button>
                  </div>
                </form>
              )}

              {relatedMessages.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    Derniers échanges Portail Client ({relatedMessages.length})
                  </p>
                  <div className="space-y-1.5">
                    {relatedMessages.map((msg) => (
                      <div key={msg.id} className="rounded-lg bg-white border border-slate-100 px-3 py-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#172554]">{msg.senderName}</span>
                          <span className="text-slate-400">{msg.timestamp}</span>
                        </div>
                        <p className="text-[#0F172A] mt-0.5 line-clamp-2">{msg.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggested Response Editor + Actions */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#0F172A]">
                    {t.requests.suggestedResponse}
                  </label>
                  <button
                    type="button"
                    onClick={handleDraftMissingDocs}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#3B82F6]/15 transition-colors"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{t.requests.draftMissingBtn}</span>
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={currentDraft}
                  onChange={(e) =>
                    setDraftOverrides((prev) => ({
                      ...prev,
                      [selectedRequest.id]: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-[#0F172A] leading-relaxed focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                />

                <div className="flex items-center justify-between gap-3">
                  {selectedRequest.draftSent ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
                      <CheckCircle2 className="h-4 w-4" />
                      Dernier message transmis au client
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#64748B]">
                      Relecture humaine recommandée avant envoi
                    </span>
                  )}

                  <button
                    onClick={handleSendDraft}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{t.requests.sendDraftBtn}</span>
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </Card>
      </div>
    </div>
  );
};
