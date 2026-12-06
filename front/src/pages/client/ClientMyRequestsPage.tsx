import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import type { ClientRequest, ClientRequestStatus } from '../../types';

const STATUS_LABELS: Record<ClientRequestStatus, string> = {
  received: 'Reçue',
  processing: 'En traitement',
  waiting_documents: 'En attente de pièces',
  waiting_validation: 'En attente de validation',
  completed: 'Clôturée',
};

export const ClientMyRequestsPage: React.FC = () => {
  const {
    t,
    currentUser,
    clientCompanies,
    accountants,
    clientRequests,
    documents,
  } = useApp();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientRequestStatus>('all');
  const [selectedReq, setSelectedReq] = useState<ClientRequest | null>(null);

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const companyName = company?.name || currentUser?.companyName || 'Carthage Distribution SARL';

  const myRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientRequests.filter((r) => {
      if (r.clientId !== clientId && r.clientName !== companyName) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [clientRequests, clientId, companyName, statusFilter, search]);

  const getAccountantName = (accId?: string) =>
    accountants.find((a) => a.id === (accId || company?.assignedAccountantId))?.name ||
    'Sarah Ben Ali';

  const renderStatus = (st: ClientRequestStatus) => {
    const variant =
      st === 'completed'
        ? 'success'
        : st === 'waiting_documents'
        ? 'warning'
        : st === 'waiting_validation'
        ? 'violet'
        : st === 'processing'
        ? 'primary'
        : 'neutral';
    return <Badge variant={variant}>{STATUS_LABELS[st]}</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.clientPages.myRequestsTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.clientPages.myRequestsSubtitle}</p>
        </div>

        <button
          onClick={() => navigate('/client/new-request')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.clientPages.newRequestBtn}</span>
        </button>
      </div>

      {/* Filters */}
      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par référence (REQ-...), sujet ou catégorie..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
          {(
            [
              'all',
              'received',
              'processing',
              'waiting_documents',
              'waiting_validation',
              'completed',
            ] as const
          ).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-white text-[#172554] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {st === 'all' ? t.common.all : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </Card>

      {/* Requests Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3 text-start">Référence</th>
                <th className="px-4 py-3 text-start">Sujet</th>
                <th className="px-4 py-3 text-start">Catégorie</th>
                <th className="px-4 py-3 text-start">Date d’envoi</th>
                <th className="px-4 py-3 text-start">Comptable assigné</th>
                <th className="px-4 py-3 text-start">{t.common.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {myRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">
                    Aucune demande trouvée pour votre entreprise.
                  </td>
                </tr>
              ) : (
                myRequests.map((req) => (
                  <tr
                    key={req.id}
                    onClick={() => setSelectedReq(req)}
                    className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-[#172554] whitespace-nowrap">
                      {req.id}
                    </td>
                    <td className="px-4 py-3 min-w-[240px]">
                      <p className="font-semibold text-[#0F172A]">{req.subject}</p>
                      <p className="text-[11px] text-[#64748B] truncate max-w-md">
                        {req.originalMessage}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#64748B]">{req.category}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#64748B] tabular-nums">
                      {req.dateReceived}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-[#0F172A]">
                      {getAccountantName(req.assignedAccountantId)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{renderStatus(req.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Client-Safe Request Detail Modal (no internal AI notes) */}
      <Modal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={selectedReq ? `${selectedReq.id} — ${selectedReq.subject}` : ''}
        subtitle={
          selectedReq
            ? `${selectedReq.category} · Comptable : ${getAccountantName(
                selectedReq.assignedAccountantId
              )}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedReq && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Soumise le {selectedReq.dateReceived}</span>
              {renderStatus(selectedReq.status)}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <p className="font-semibold text-[#0F172A] mb-1">Votre message</p>
              <p className="text-[#64748B] leading-relaxed">{selectedReq.originalMessage}</p>
            </div>

            {/* Related Documents */}
            <div>
              <p className="font-semibold text-[#0F172A] mb-2">Pièces associées</p>
              <div className="flex flex-wrap gap-2">
                {selectedReq.receivedDocuments.map((docName, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#172554]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#3B82F6]" />
                    {docName}
                  </span>
                ))}
                {selectedReq.attachedDocumentIds?.map((docId) => {
                  const found = documents.find((d) => d.id === docId);
                  if (!found) return null;
                  return (
                    <span
                      key={docId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {found.fileName}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Sanitized Timeline History */}
            {selectedReq.timeline && selectedReq.timeline.length > 0 && (
              <div>
                <p className="font-semibold text-[#0F172A] mb-2">Historique de traitement</p>
                <div className="space-y-2 border-s-2 border-slate-200 ps-3.5 ms-1.5">
                  {selectedReq.timeline
                    .filter((step) => step.status !== 'upcoming')
                    .map((step) => (
                      <div key={step.id} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-[#3B82F6]" />
                            {step.title}
                          </span>
                          <span className="text-[10px] text-[#64748B] tabular-nums">
                            {step.date}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B]">{step.description}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
