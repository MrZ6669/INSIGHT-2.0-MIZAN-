import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import type { RequestTimelineStepStatus } from '../../types';

export const ClientTrackingPage: React.FC = () => {
  const { t, currentUser, clientCompanies, accountants, clientRequests } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const companyName = company?.name || currentUser?.companyName || 'Carthage Distribution SARL';
  const assignedAcc = accountants.find((a) => a.id === company?.assignedAccountantId);

  const myRequests = clientRequests.filter(
    (r) => r.clientId === clientId || r.clientName === companyName
  );
  const [selectedId, setSelectedId] = useState<string>(myRequests[0]?.id || '');

  const selectedRequest =
    myRequests.find((r) => r.id === selectedId) || myRequests[0];

  const renderStepIcon = (status: RequestTimelineStepStatus) => {
    if (status === 'completed') {
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#16A34A] text-white">
          <CheckCircle2 className="h-4 w-4" />
        </div>
      );
    }
    if (status === 'current') {
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3B82F6] text-white ring-4 ring-[#3B82F6]/20">
          <Clock className="h-4 w-4" />
        </div>
      );
    }
    if (status === 'attention') {
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F59E0B] text-white ring-4 ring-[#F59E0B]/20">
          <AlertCircle className="h-4 w-4" />
        </div>
      );
    }
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-slate-200 bg-white text-slate-300">
        <Circle className="h-3.5 w-3.5" />
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.clientPages.trackingTitle}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">{t.clientPages.trackingSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Request Selector List */}
        <Card padding="none" className="lg:col-span-4 overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-[#0F172A]">
            Sélectionnez une demande ({myRequests.length})
          </div>
          <div className="divide-y divide-slate-100">
            {myRequests.map((req) => {
              const active = selectedRequest?.id === req.id;
              return (
                <button
                  key={req.id}
                  onClick={() => setSelectedId(req.id)}
                  className={`w-full p-4 text-start transition-colors ${
                    active ? 'bg-[#3B82F6]/[0.06]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#172554]">
                      {req.id}
                    </span>
                    <span className="text-[11px] text-[#64748B]">{req.dateReceived}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#0F172A] mt-1">{req.subject}</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{req.category}</p>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Visual Lifecycle Timeline */}
        <Card className="lg:col-span-8 space-y-5">
          {selectedRequest ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#3B82F6]">
                    {selectedRequest.id}
                  </span>
                  <h2 className="text-lg font-semibold text-[#0F172A] mt-0.5">
                    {selectedRequest.subject}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-[#172554]" />
                    <span>
                      Responsable : <strong>{assignedAcc?.name || 'Sarah Ben Ali'}</strong>
                    </span>
                  </p>
                </div>
                <Badge
                  variant={
                    selectedRequest.status === 'completed'
                      ? 'success'
                      : selectedRequest.status === 'waiting_documents'
                      ? 'warning'
                      : 'primary'
                  }
                >
                  {selectedRequest.status === 'completed'
                    ? 'Clôturée'
                    : selectedRequest.status === 'waiting_documents'
                    ? 'Pièces attendues'
                    : selectedRequest.status === 'waiting_validation'
                    ? 'Validation en cours'
                    : 'En traitement'}
                </Badge>
              </div>

              <div className="space-y-5">
                {(selectedRequest.timeline || []).map((step, index, arr) => (
                  <div key={step.id} className="relative flex items-start gap-4">
                    {index < arr.length - 1 && (
                      <span
                        className={`absolute top-8 start-4 -translate-x-1/2 rtl:translate-x-1/2 w-0.5 h-[calc(100%+12px)] ${
                          step.status === 'completed' ? 'bg-[#16A34A]/40' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    <div className="relative z-10 shrink-0">{renderStepIcon(step.status)}</div>
                    <div className="flex-1 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0F172A]">{step.title}</p>
                        <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                          {step.date}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-[#64748B] py-8 text-center">
              Aucune demande disponible pour suivi.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};
