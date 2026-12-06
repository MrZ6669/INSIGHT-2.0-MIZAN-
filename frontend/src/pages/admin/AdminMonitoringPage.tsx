import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Download,
  Info,
  Search,
  Shield,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { exportToCSV } from '../../utils/formatters';
import type { MonitoringEventCategory, UserRole } from '../../types';

const CATEGORY_LABELS: Record<MonitoringEventCategory, string> = {
  login: 'Connexion / Session',
  upload: 'Import document',
  ai_processing: 'Traitement IA',
  accountant_action: 'Action comptable',
  client_request: 'Demande client',
  validation: 'Validation',
  security: 'Sécurité & Accès',
};

export const AdminMonitoringPage: React.FC = () => {
  const { t, globalEvents, addToast } = useApp();

  const [shown, setShown] = useState(300);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole | 'ai_agent'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MonitoringEventCategory>('all');
  const [dateFilter, setDateFilter] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return globalEvents.filter((ev) => {
      if (roleFilter !== 'all' && ev.userRole !== roleFilter) return false;
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (dateFilter && !ev.timestamp.startsWith(dateFilter)) return false;
      if (!q) return true;
      return (
        ev.userName.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        ev.target.toLowerCase().includes(q) ||
        ev.details.toLowerCase().includes(q)
      );
    });
  }, [globalEvents, roleFilter, categoryFilter, dateFilter, search]);

  const handleExport = () => {
    exportToCSV(
      'MIZAN_Monitoring_Global.csv',
      ['Horodatage', 'Utilisateur', 'Rôle', 'Catégorie', 'Action', 'Cible', 'Détails', 'Sévérité'],
      filtered.map((e) => [
        e.timestamp,
        e.userName,
        e.userRole,
        CATEGORY_LABELS[e.category],
        e.action,
        e.target,
        e.details,
        e.severity,
      ])
    );
    addToast({
      type: 'success',
      title: 'Journal de supervision exporté',
      description: `${filtered.length} événement(s) exportés en CSV.`,
    });
  };

  const renderRoleBadge = (role: UserRole | 'ai_agent') => {
    if (role === 'admin') return <Badge variant="violet">Admin</Badge>;
    if (role === 'accountant') return <Badge variant="primary">Comptable</Badge>;
    if (role === 'client') return <Badge variant="neutral">Client</Badge>;
    return <Badge variant="success">Agent IA</Badge>;
  };

  const renderSeverity = (sev: 'info' | 'warning' | 'critical') => {
    if (sev === 'critical') {
      return (
        <Badge variant="danger">
          <AlertOctagon className="h-3 w-3" /> Critique
        </Badge>
      );
    }
    if (sev === 'warning') {
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3 w-3" /> Alerte
        </Badge>
      );
    }
    return (
      <Badge variant="neutral">
        <Info className="h-3 w-3" /> Info
      </Badge>
    );
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.adminPages.monitoringTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.adminPages.monitoringSubtitle}</p>
        </div>

        <button
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] shadow-sm transition-colors"
        >
          <Download className="h-4 w-4 text-[#3B82F6]" />
          <span>Exporter CSV</span>
        </button>
      </div>

      {/* Filters */}
      <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par utilisateur, action, document..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole | 'ai_agent')}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Tous les rôles</option>
            <option value="admin">Admin</option>
            <option value="accountant">Comptable</option>
            <option value="client">Client</option>
            <option value="ai_agent">Agents IA</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | MonitoringEventCategory)
            }
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Toutes catégories</option>
            {(Object.keys(CATEGORY_LABELS) as MonitoringEventCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none"
          />
          {dateFilter && (
            <button
              onClick={() => setDateFilter('')}
              className="text-xs font-medium text-[#3B82F6] hover:underline"
            >
              Effacer date
            </button>
          )}
        </div>
      </Card>

      {/* Events Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3 text-start">Date & Heure</th>
                <th className="px-4 py-3 text-start">Acteur</th>
                <th className="px-4 py-3 text-start">Rôle</th>
                <th className="px-4 py-3 text-start">Catégorie</th>
                <th className="px-4 py-3 text-start">Événement & Cible</th>
                <th className="px-4 py-3 text-start">Sévérité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                    <Shield className="mx-auto h-7 w-7 text-slate-300 mb-1.5" />
                    Aucun événement correspondant aux filtres sélectionnés.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, shown).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-[#64748B] tabular-nums">
                      {ev.timestamp}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-[#0F172A]">{ev.userName}</p>
                      {ev.ipAddress && (
                        <p className="text-[10px] font-mono text-slate-400">IP {ev.ipAddress}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{renderRoleBadge(ev.userRole)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#64748B]">
                      {CATEGORY_LABELS[ev.category]}
                    </td>
                    <td className="px-4 py-3 min-w-[260px]">
                      <p className="font-semibold text-[#0F172A]">{ev.action}</p>
                      <p className="text-[11px] text-[#3B82F6] font-mono">{ev.target}</p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">{ev.details}</p>
                      {ev.meta && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {(['step', 'model', 'data_class', 'duration_ms', 'result', 'file_id', 'input_ref'] as const)
                            .filter((k) => ev.meta?.[k])
                            .map((k) => (
                              <span key={k} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-[#475569]">
                                {k === 'duration_ms' ? `${ev.meta?.[k]} ms` : `${k}=${String(ev.meta?.[k]).slice(0, 24)}`}
                              </span>
                            ))}
                          {ev.meta.hash && (
                            <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[10px] text-[#3730A3]"
                              title={`hash ${ev.meta.hash}\nprev ${ev.meta.prev_hash ?? ''}`}>
                              chaîne #{ev.meta.hash.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{renderSeverity(ev.severity)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > shown && (
          <div className="border-t border-slate-100 px-4 py-3 text-center text-xs text-[#64748B]">
            {shown} / {filtered.length} événements ·{' '}
            <button onClick={() => setShown((n) => n + 300)} className="font-semibold text-[#2563EB] hover:underline">Afficher plus</button>
          </div>
        )}
      </Card>
    </div>
  );
};
