import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Edit3,
  ListChecks,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTHS_FR, TAX_OBLIGATIONS_CATALOG } from '../data/constants';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DeadlineRadar } from '../components/insights/Insights';
import type {
  AccountingTask,
  AccountingTaskStatus,
  PriorityLevel,
  TaxObligationType,
} from '../types';

export const TaxCalendarPage: React.FC = () => {
  const {
    language,
    clientCompanies,
    accountants,
    accountingTasks,
    createAccountingTask,
    updateAccountingTask,
    completeAccountingTask,
    deleteAccountingTask,
  } = useApp();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [monthFilter, setMonthFilter] = useState<number>(12); // 0 = all months
  const [yearFilter, setYearFilter] = useState<number>(2026);
  const [clientFilter, setClientFilter] = useState('all');
  const [obligationFilter, setObligationFilter] = useState<'all' | TaxObligationType>('all');
  const [accountantFilter, setAccountantFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountingTaskStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AccountingTask | null>(null);
  const [formClientId, setFormClientId] = useState(clientCompanies[0]?.id || '');
  const [formObligation, setFormObligation] = useState<TaxObligationType>('declaration_mensuelle');
  const [formMonth, setFormMonth] = useState(12);
  const [formYear, setFormYear] = useState(2026);
  const [formDueDate, setFormDueDate] = useState('2026-12-15');
  const [formAccountantId, setFormAccountantId] = useState(accountants[0]?.id || '');
  const [formPriority, setFormPriority] = useState<PriorityLevel>('high');
  const [formStatus, setFormStatus] = useState<AccountingTaskStatus>('a_preparer');
  const [formNotes, setFormNotes] = useState('');

  const filteredTasks = useMemo(() => {
    return accountingTasks.filter((tk) => {
      if (yearFilter && tk.year !== yearFilter) return false;
      if (monthFilter !== 0 && tk.month !== monthFilter) return false;
      if (clientFilter !== 'all' && tk.clientId !== clientFilter) return false;
      if (obligationFilter !== 'all' && tk.obligationType !== obligationFilter) return false;
      if (accountantFilter !== 'all' && tk.assignedAccountantId !== accountantFilter) return false;
      if (statusFilter !== 'all' && tk.status !== statusFilter) return false;
      return true;
    });
  }, [
    accountingTasks,
    yearFilter,
    monthFilter,
    clientFilter,
    obligationFilter,
    accountantFilter,
    statusFilter,
  ]);

  const overdueCount = accountingTasks.filter((t) => t.status === 'en_retard').length;
  const upcomingCount = accountingTasks.filter(
    (t) => t.status === 'a_preparer' || t.status === 'en_cours'
  ).length;
  const waitingDocsCount = accountingTasks.filter(
    (t) => t.status === 'en_attente_documents'
  ).length;
  const completedCount = accountingTasks.filter((t) => t.status === 'termine').length;

  const getAccountantName = (id: string) =>
    accountants.find((a) => a.id === id)?.name || 'Non assigné';

  const getObligationLabel = (type: TaxObligationType) => {
    const ob = TAX_OBLIGATIONS_CATALOG.find((o) => o.type === type);
    if (!ob) return type;
    if (language === 'en') return ob.labelEn;
    if (language === 'ar') return ob.labelAr;
    return ob.labelFr;
  };

  const renderStatus = (st: AccountingTaskStatus) => {
    if (st === 'termine') return <Badge variant="success">Terminé</Badge>;
    if (st === 'en_retard') return <Badge variant="danger">En retard</Badge>;
    if (st === 'pret_a_valider') return <Badge variant="violet">Prêt à valider</Badge>;
    if (st === 'en_attente_documents') return <Badge variant="warning">Attente pièces</Badge>;
    if (st === 'en_cours') return <Badge variant="primary">En cours</Badge>;
    return <Badge variant="neutral">À préparer</Badge>;
  };

  const openCreate = () => {
    setEditingTask(null);
    setFormClientId(clientCompanies[0]?.id || '');
    setFormObligation('declaration_mensuelle');
    setFormMonth(monthFilter || 12);
    setFormYear(yearFilter || 2026);
    setFormDueDate(`${yearFilter}-${String(monthFilter || 12).padStart(2, '0')}-15`);
    setFormAccountantId(accountants[0]?.id || '');
    setFormPriority('high');
    setFormStatus('a_preparer');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEdit = (tk: AccountingTask) => {
    setEditingTask(tk);
    setFormClientId(tk.clientId);
    setFormObligation(tk.obligationType);
    setFormMonth(tk.month);
    setFormYear(tk.year);
    setFormDueDate(tk.dueDate);
    setFormAccountantId(tk.assignedAccountantId);
    setFormPriority(tk.priority);
    setFormStatus(tk.status);
    setFormNotes(tk.notes);
    setModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    const comp = clientCompanies.find((c) => c.id === formClientId);
    const ob = TAX_OBLIGATIONS_CATALOG.find((o) => o.type === formObligation);
    if (!comp || !ob) return;

    const payload = {
      clientId: comp.id,
      companyName: comp.name,
      obligationType: ob.type,
      obligationLabel: ob.labelFr,
      frequency: ob.frequency,
      periodLabel: `${MONTHS_FR[formMonth - 1]} ${formYear}`,
      month: formMonth,
      year: formYear,
      dueDate: formDueDate,
      assignedAccountantId: formAccountantId,
      status: formStatus,
      priority: formPriority,
      relatedDocumentIds: editingTask?.relatedDocumentIds || [],
      relatedDocumentNames: editingTask?.relatedDocumentNames || [],
      notes: formNotes.trim(),
    };

    if (editingTask) {
      updateAccountingTask(editingTask.id, payload);
    } else {
      createAccountingTask(payload);
    }
    setModalOpen(false);
  };

  // Calendar days calculation for monthFilter (or 12 if 0)
  const activeCalendarMonth = monthFilter || 12;
  const daysInMonth = new Date(yearFilter, activeCalendarMonth, 0).getDate();
  const firstWeekDay = (new Date(yearFilter, activeCalendarMonth - 1, 1).getDay() + 6) % 7; // Mon=0

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <DeadlineRadar limit={30} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Calendrier Fiscal & Social Tunisien
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Planification des 8 obligations fiscales et sociales par client. Échéances et périodicités paramétrables par dossier.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs">
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                viewMode === 'list' ? 'bg-[#172554] text-white' : 'text-[#64748B]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" /> Liste
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                viewMode === 'calendar' ? 'bg-[#172554] text-white' : 'text-[#64748B]'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" /> Calendrier
            </button>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Nouvelle échéance</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Échéances à venir / en cours</p>
            <p className="mt-1 text-2xl font-bold text-[#172554] tabular-nums">{upcomingCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#3B82F6]">
            <Clock className="h-5 w-5" />
          </div>
        </Card>
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">En attente de documents client</p>
            <p className="mt-1 text-2xl font-bold text-[#D97706] tabular-nums">{waitingDocsCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#D97706]">
            <Clock className="h-5 w-5" />
          </div>
        </Card>
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Obligations en retard</p>
            <p className="mt-1 text-2xl font-bold text-[#DC2626] tabular-nums">{overdueCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-[#DC2626]">
            <AlertOctagon className="h-5 w-5" />
          </div>
        </Card>
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Déclarations clôturées</p>
            <p className="mt-1 text-2xl font-bold text-[#16A34A] tabular-nums">{completedCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card padding="sm" className="flex flex-wrap items-center gap-2 text-xs">
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-semibold text-[#172554]"
        >
          <option value={2026}>2026</option>
          <option value={2025}>2025</option>
        </select>
        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium"
        >
          <option value={0}>Tous les mois</option>
          {MONTHS_FR.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium"
        >
          <option value="all">Tous les clients</option>
          {clientCompanies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={obligationFilter}
          onChange={(e) => setObligationFilter(e.target.value as 'all' | TaxObligationType)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium"
        >
          <option value="all">Toutes obligations (8 types)</option>
          {TAX_OBLIGATIONS_CATALOG.map((o) => (
            <option key={o.type} value={o.type}>
              {o.labelFr}
            </option>
          ))}
        </select>
        <select
          value={accountantFilter}
          onChange={(e) => setAccountantFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium"
        >
          <option value="all">Tous comptables</option>
          {accountants.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountingTaskStatus)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium"
        >
          <option value="all">Tous statuts</option>
          <option value="a_preparer">À préparer</option>
          <option value="en_cours">En cours</option>
          <option value="en_attente_documents">Attente documents</option>
          <option value="pret_a_valider">Prêt à valider</option>
          <option value="en_retard">En retard</option>
          <option value="termine">Terminé</option>
        </select>
      </Card>

      {viewMode === 'list' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                  <th className="px-4 py-3 text-start">Obligation</th>
                  <th className="px-4 py-3 text-start">Client</th>
                  <th className="px-4 py-3 text-start">Période</th>
                  <th className="px-4 py-3 text-start">Échéance</th>
                  <th className="px-4 py-3 text-start">Comptable</th>
                  <th className="px-4 py-3 text-start">Statut</th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((tk) => (
                  <tr key={tk.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">{getObligationLabel(tk.obligationType)}</p>
                      <p className="text-[11px] text-[#64748B] truncate max-w-xs">{tk.notes || tk.frequency}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#172554]">{tk.companyName}</td>
                    <td className="px-4 py-3 text-[#475569]">{tk.periodLabel}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#0F172A]">{tk.dueDate}</td>
                    <td className="px-4 py-3 text-[#475569]">{getAccountantName(tk.assignedAccountantId)}</td>
                    <td className="px-4 py-3">{renderStatus(tk.status)}</td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {tk.status !== 'termine' && (
                          <button
                            onClick={() => completeAccountingTask(tk.id)}
                            title="Marquer comme terminé"
                            className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(tk)}
                          title="Modifier l'échéance"
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteAccountingTask(tk.id)}
                          title="Supprimer l'échéance"
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-rose-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {MONTHS_FR[activeCalendarMonth - 1]} {yearFilter}
            </h2>
            <span className="text-xs text-[#64748B]">Cliquez sur une tâche pour l'éditer</span>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-[#64748B] mb-2">
                {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: firstWeekDay }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="min-h-[84px] rounded-xl bg-slate-50/50" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dateStr = `${yearFilter}-${String(activeCalendarMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dayTasks = filteredTasks.filter((tk) => tk.dueDate === dateStr);
                  return (
                    <div
                      key={day}
                      className="min-h-[84px] rounded-xl border border-slate-200 bg-white p-1.5 text-start"
                    >
                      <p className="text-[11px] font-semibold text-[#0F172A] mb-1">{day}</p>
                      <div className="space-y-1">
                        {dayTasks.map((tk) => (
                          <button
                            key={tk.id}
                            onClick={() => openEdit(tk)}
                            className={`block w-full truncate rounded-md px-1.5 py-0.5 text-start text-[10px] font-semibold ${
                              tk.status === 'termine'
                                ? 'bg-emerald-50 text-[#16A34A]'
                                : tk.status === 'en_retard'
                                ? 'bg-rose-50 text-[#DC2626]'
                                : 'bg-blue-50 text-[#172554]'
                            }`}
                            title={`${tk.obligationLabel} — ${tk.companyName}`}
                          >
                            {tk.companyName.split(' ')[0]} · {tk.obligationLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Référentiel des 8 obligations */}
      <Card>
        <h2 className="text-sm font-semibold text-[#0F172A] mb-3">
          Référentiel des Obligations Fiscales & Sociales (Paramétrables par dossier)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {TAX_OBLIGATIONS_CATALOG.map((ob) => (
            <div key={ob.type} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
              <p className="font-semibold text-[#172554]">{ob.labelFr}</p>
              <p className="mt-1 text-[11px] font-medium text-[#3B82F6]">Fréquence : {ob.frequency}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">{ob.configurableNote}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? `Modifier ${editingTask.obligationLabel}` : 'Planifier une obligation comptable'}
        subtitle="Dates d'échéance configurables selon le dossier client"
      >
        <form onSubmit={handleSaveTask} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Client</label>
              <select
                value={formClientId}
                onChange={(e) => setFormClientId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {clientCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Type d'obligation</label>
              <select
                value={formObligation}
                onChange={(e) => setFormObligation(e.target.value as TaxObligationType)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {TAX_OBLIGATIONS_CATALOG.map((o) => (
                  <option key={o.type} value={o.type}>
                    {o.labelFr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Mois & Année</label>
              <div className="flex gap-2">
                <select
                  value={formMonth}
                  onChange={(e) => setFormMonth(Number(e.target.value))}
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2"
                >
                  {MONTHS_FR.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={formYear}
                  onChange={(e) => setFormYear(Number(e.target.value))}
                  className="w-24 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2"
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Date d'échéance (configurable)</label>
              <input
                type="date"
                required
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Comptable assigné</label>
              <select
                value={formAccountantId}
                onChange={(e) => setFormAccountantId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {accountants.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Statut & Priorité</label>
              <div className="flex gap-2">
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as AccountingTaskStatus)}
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2 py-2"
                >
                  <option value="a_preparer">À préparer</option>
                  <option value="en_cours">En cours</option>
                  <option value="en_attente_documents">Attente docs</option>
                  <option value="pret_a_valider">Prêt à valider</option>
                  <option value="en_retard">En retard</option>
                  <option value="termine">Terminé</option>
                </select>
                <select
                  value={formPriority}
                  onChange={(e) => setFormPriority(e.target.value as PriorityLevel)}
                  className="w-28 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2 py-2"
                >
                  <option value="urgent">Urgente</option>
                  <option value="high">Haute</option>
                  <option value="normal">Normale</option>
                </select>
              </div>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Note de suivi cabinet</label>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Pièces à collecter, observations..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
