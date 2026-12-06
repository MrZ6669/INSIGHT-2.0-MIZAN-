import React, { useMemo, useState } from 'react';
import { Bot, ChevronLeft, ChevronRight, Search, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';

const PAGE_SIZE = 6;

export const ActivityLogsPage: React.FC = () => {
  const { t, language, activityLogs } = useApp();

  const [actorFilter, setActorFilter] = useState<'all' | 'ai' | 'user'>('all');
  const [approvalFilter, setApprovalFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((entry) => {
      if (actorFilter !== 'all' && entry.actorType !== actorFilter) return false;
      if (approvalFilter !== 'all' && entry.approvalStatus !== approvalFilter) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.relatedDocument.toLowerCase().includes(q) ||
        entry.client.toLowerCase().includes(q)
      );
    });
  }, [activityLogs, actorFilter, approvalFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filteredLogs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const renderApprovalBadge = (status: string) => {
    if (status === 'approved') return <Badge variant="success">Approuvé par comptable</Badge>;
    if (status === 'pending_approval')
      return <Badge variant="violet">En attente validation</Badge>;
    if (status === 'rejected') return <Badge variant="danger">Rejeté</Badge>;
    if (status === 'changes_requested')
      return <Badge variant="warning">Modifications demandées</Badge>;
    return <Badge variant="neutral">Journalisé (lecture/brouillon)</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.logs.title}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">{t.logs.subtitle}</p>
      </div>

      {/* Filters */}
      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher par agent, action, document ou client..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
            {(
              [
                { id: 'all', label: t.common.all },
                { id: 'ai', label: 'Agents IA' },
                { id: 'user', label: 'Comptable' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  setActorFilter(opt.id);
                  setPage(1);
                }}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  actorFilter === opt.id
                    ? 'bg-white text-[#172554] shadow-sm'
                    : 'text-[#64748B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Tous statuts d’approbation</option>
            <option value="approved">Approuvé par comptable</option>
            <option value="pending_approval">En attente validation</option>
            <option value="rejected">Rejeté</option>
            <option value="auto_logged">Journalisé automatiquement</option>
          </select>
        </div>
      </Card>

      {/* Audit Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3 text-start">{t.logs.actor}</th>
                <th className="px-4 py-3 text-start">{t.logs.action}</th>
                <th className="px-4 py-3 text-start">{t.logs.document}</th>
                <th className="px-4 py-3 text-start">{t.logs.timestamp}</th>
                <th className="px-4 py-3 text-start">{t.logs.result}</th>
                <th className="px-4 py-3 text-start">{t.logs.approvalStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    {entry.actorType === 'ai' && entry.agentId ? (
                      <AgentBadge agentId={entry.agentId} lang={language} />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                        {entry.actorType === 'user' ? (
                          <UserCheck className="h-3.5 w-3.5" />
                        ) : (
                          <Bot className="h-3.5 w-3.5" />
                        )}
                        <span>{entry.actorName}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 min-w-[220px]">
                    <p className="font-semibold text-[#0F172A]">{entry.action}</p>
                    <p className="text-[11px] text-[#64748B]">{entry.client}</p>
                    {(entry.step || entry.dataClass) && (
                      <p className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">
                        {[entry.step && `étape ${entry.step}`, entry.dataClass && `données ${entry.dataClass}`].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#172554] whitespace-nowrap">
                    {entry.relatedDocument}
                  </td>
                  <td className="px-4 py-3 text-[#64748B] whitespace-nowrap tabular-nums">
                    {entry.timestamp}
                  </td>
                  <td className="px-4 py-3 text-[#0F172A] min-w-[200px]">{entry.result}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {renderApprovalBadge(entry.approvalStatus)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-[#64748B]">
          <span>
            Page {currentPage} sur {totalPages} ({filteredLogs.length} événements)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Page précédente"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Page suivante"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
