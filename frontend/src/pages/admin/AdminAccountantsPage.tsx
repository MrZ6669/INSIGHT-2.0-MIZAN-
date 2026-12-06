import React, { useState } from 'react';
import { emailError, formatPhoneInput, passwordError, personNameError, phoneError, usernameError } from '../../utils/validation';
import { PasswordField } from '../../components/ui/PasswordField';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Link2,
  Mail,
  Phone,
  Plus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import type { AccountantProfile, AccountantStatus } from '../../types';

export const AdminAccountantsPage: React.FC = () => {
  const {
    t,
    accountants,
    clientCompanies,
    createAccountant,
    updateAccountant,
    assignClientsToAccountant,
  } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AccountantProfile | null>(null);
  const [assignModalAcc, setAssignModalAcc] = useState<AccountantProfile | null>(null);
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+216 ');
  const [title, setTitle] = useState('Comptable Confirmé');
  const [specialty, setSpecialty] = useState('');
  const [status, setStatus] = useState<AccountantStatus>('active');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const openCreate = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('+216 ');
    setTitle('Comptable Confirmé');
    setSpecialty('TVA, Rapprochement bancaire & Déclarations mensuelles');
    setStatus('active');
    setUsername('');
    setPassword('');
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (acc: AccountantProfile) => {
    setEditing(acc);
    setName(acc.name);
    setEmail(acc.email);
    setPhone(acc.phone);
    setTitle(acc.title);
    setSpecialty(acc.specialty);
    setStatus(acc.status);
    setUsername(acc.id);
    setPassword('');
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    // Shown early; the server checks the same rules again.
    const next: Record<string, string> = {
      name: personNameError(name),
      email: emailError(email),
      phone: phoneError(phone),
      username: editing ? '' : usernameError(username),
      password: editing ? (password ? passwordError(password, username) : '') : passwordError(password, username),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (editing) {
      updateAccountant(editing.id, { name, email, phone, title, specialty, status, ...(password ? { password } : {}) });
    } else {
      createAccountant({
        username: username.trim().toLowerCase(),
        password,
        name,
        email,
        phone,
        title,
        specialty,
        status,
        assignedClientIds: [],
        pendingTasks: 0,
        validationsCompleted: 0,
        avgProcessingMinutes: 14,
        accuracyScore: 98.0,
      });
    }
    setFormOpen(false);
  };

  const openAssignModal = (acc: AccountantProfile) => {
    setAssignModalAcc(acc);
    setSelectedClientIds(acc.assignedClientIds);
  };

  const toggleClientSelection = (clientId: string) => {
    setSelectedClientIds((prev) =>
      prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId]
    );
  };

  const saveAssignments = () => {
    if (!assignModalAcc) return;
    assignClientsToAccountant(assignModalAcc.id, selectedClientIds);
    setAssignModalAcc(null);
  };

  const renderStatus = (st: AccountantStatus) => {
    if (st === 'active') return <Badge variant="success">Actif</Badge>;
    if (st === 'on_leave') return <Badge variant="warning">En congé</Badge>;
    return <Badge variant="neutral">Inactif</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.adminPages.accountantsTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.adminPages.accountantsSubtitle}</p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>{t.adminPages.addAccountant}</span>
        </button>
      </div>

      {/* Accountant Cards Directory */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {accountants.map((acc) => {
          const assignedCompanies = clientCompanies.filter((c) =>
            acc.assignedClientIds.includes(c.id)
          );
          const workloadPct = Math.min(100, acc.pendingTasks * 10 + assignedCompanies.length * 15);

          return (
            <Card key={acc.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172554] text-sm font-bold text-white">
                      {acc.name
                        .split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-[#0F172A]">{acc.name}</h2>
                      <p className="text-xs text-[#3B82F6] font-medium">{acc.title}</p>
                    </div>
                  </div>
                  {renderStatus(acc.status)}
                </div>

                <p className="text-xs text-[#64748B] leading-relaxed">{acc.specialty}</p>

                <div className="space-y-1 text-xs text-[#64748B]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{acc.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span>{acc.phone}</span>
                  </div>
                </div>

                {/* Performance & Workload Metrics */}
                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-2.5 text-center">
                    <p className="text-[10px] text-[#64748B]">Clients</p>
                    <p className="text-base font-bold text-[#0F172A] tabular-nums">
                      {assignedCompanies.length}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-2.5 text-center">
                    <p className="text-[10px] text-[#64748B]">En attente</p>
                    <p className="text-base font-bold text-[#F59E0B] tabular-nums">
                      {acc.pendingTasks}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-2.5 text-center">
                    <p className="text-[10px] text-[#64748B]">Précision</p>
                    <p className="text-base font-bold text-[#16A34A] tabular-nums">
                      {acc.accuracyScore}%
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#64748B] flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Charge de travail
                    </span>
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {workloadPct}% ({acc.validationsCompleted} validations)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        workloadPct > 80
                          ? 'bg-[#F59E0B]'
                          : 'bg-gradient-to-r from-[#172554] to-[#3B82F6]'
                      }`}
                      style={{ width: `${workloadPct}%` }}
                    />
                  </div>
                </div>

                {/* Assigned Clients Preview */}
                <div>
                  <p className="text-[11px] font-semibold text-[#0F172A] mb-1.5">
                    Portefeuille assigné
                  </p>
                  {assignedCompanies.length === 0 ? (
                    <p className="text-[11px] text-[#64748B]">Aucune entreprise assignée</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {assignedCompanies.map((comp) => (
                        <span
                          key={comp.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#172554]"
                        >
                          <Building2 className="h-3 w-3 text-[#3B82F6]" />
                          {comp.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                <button
                  onClick={() => openAssignModal(acc)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#172554] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Assigner clients</span>
                </button>
                <button
                  onClick={() => openEdit(acc)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] transition-colors"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Modifier</span>
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add / Edit Accountant Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Modifier ${editing.name}` : t.adminPages.addAccountant}
        subtitle="Profil professionnel du cabinet"
      >
        <form onSubmit={handleSave} noValidate className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Nom complet</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Titre professionnel</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Téléphone</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                inputMode="numeric"
                placeholder="+216 XX XXX XXX"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
              {phoneError(phone, false) && <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{phoneError(phone, false)}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Identifiant de connexion</label>
              <input
                type="text"
                value={username}
                disabled={Boolean(editing)}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))}
                placeholder="ex : prenom.nom"
                maxLength={64}
                autoComplete="off"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              {errors.username && <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{errors.username}</p>}
            </div>
            <PasswordField
              label={editing ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe'}
              value={password}
              onChange={setPassword}
              required={!editing}
              placeholder={editing ? 'Laisser vide pour garder l’actuel' : undefined}
              error={errors.password}
              hint={editing ? undefined : 'À transmettre au comptable ; seule une empreinte (argon2) est stockée.'}
            />
          </div>
          {(errors.name || errors.email || errors.phone) && (
            <p className="text-[11px] font-medium text-[#DC2626]">{[errors.name, errors.email, errors.phone].filter(Boolean).join(' · ')}</p>
          )}

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Spécialité</label>
            <input
              type="text"
              required
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Statut</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AccountantStatus)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
            >
              <option value="active">Actif</option>
              <option value="on_leave">En congé</option>
              <option value="inactive">Inactif</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              {t.documents.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Clients Modal */}
      <Modal
        open={Boolean(assignModalAcc)}
        onClose={() => setAssignModalAcc(null)}
        title={assignModalAcc ? `Assigner des clients — ${assignModalAcc.name}` : ''}
        subtitle="Sélectionnez les entreprises tunisiennes gérées par ce comptable."
      >
        {assignModalAcc && (
          <div className="space-y-4 text-xs">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 max-h-72 overflow-y-auto">
              {clientCompanies.map((comp) => {
                const checked = selectedClientIds.includes(comp.id);
                const otherAcc =
                  comp.assignedAccountantId &&
                  comp.assignedAccountantId !== assignModalAcc.id
                    ? accountants.find((a) => a.id === comp.assignedAccountantId)?.name
                    : null;

                return (
                  <label
                    key={comp.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClientSelection(comp.id)}
                        className="h-4 w-4 rounded border-slate-300 text-[#172554]"
                      />
                      <div>
                        <p className="font-semibold text-[#0F172A]">{comp.name}</p>
                        <p className="text-[11px] text-[#64748B] font-mono">
                          MF : {comp.matriculeFiscal} · {comp.city}
                        </p>
                      </div>
                    </div>
                    {otherAcc ? (
                      <span className="text-[10px] text-[#64748B]">Actuel : {otherAcc}</span>
                    ) : checked ? (
                      <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                    ) : (
                      <Briefcase className="h-3.5 w-3.5 text-slate-300" />
                    )}
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAssignModalAcc(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
              >
                {t.documents.cancel}
              </button>
              <button
                onClick={saveAssignments}
                className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
              >
                Enregistrer l’affectation ({selectedClientIds.length})
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
