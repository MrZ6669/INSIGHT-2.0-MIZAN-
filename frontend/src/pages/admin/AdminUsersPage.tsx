import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import type { PlatformUser, UserAccountStatus, UserRole } from '../../types';
import {
  emailError,
  formatPhoneInput,
  generatePassword,
  passwordError,
  passwordStrength,
  personNameError,
  phoneError,
  usernameError,
} from '../../utils/validation';

const FieldError: React.FC<{ msg?: string }> = ({ msg }) =>
  msg ? <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{msg}</p> : null;

export const AdminUsersPage: React.FC = () => {
  const {
    t,
    platformUsers,
    clientCompanies,
    createPlatformUser,
    updatePlatformUser,
    toggleUserStatus,
    deleteUser,
  } = useApp();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserAccountStatus>('all');

  const [detailUser, setDetailUser] = useState<PlatformUser | null>(null);
  const [confirmToggleUser, setConfirmToggleUser] = useState<PlatformUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformUser | null>(null);
  const [deleteTyped, setDeleteTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<PlatformUser | null>(null);

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('+216 ');
  const [formRole, setFormRole] = useState<UserRole>('client');
  const [formClientId, setFormClientId] = useState<string>('');
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return platformUsers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.companyName || '').toLowerCase().includes(q)
      );
    });
  }, [platformUsers, roleFilter, statusFilter, search]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('+216 ');
    setFormUsername('');
    setFormPassword('');
    setShowPassword(false);
    setErrors({});
    setFormRole('client');
    setFormClientId(clientCompanies[0]?.id || '');
    setFormOpen(true);
  };

  const openEditModal = (u: PlatformUser) => {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPhone(u.phone || '+216 ');
    setFormUsername(u.id);
    setFormPassword('');
    setShowPassword(false);
    setErrors({});
    setFormRole(u.role);
    setFormClientId(u.clientId || clientCompanies[0]?.id || '');
    setFormOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    // Shown early here; the server applies the same rules and is the one that decides.
    const next: Record<string, string> = {
      name: personNameError(formName),
      email: emailError(formEmail),
      phone: phoneError(formPhone),
      username: editingUser ? '' : usernameError(formUsername),
      password: editingUser
        ? formPassword ? passwordError(formPassword, formUsername) : ''
        : passwordError(formPassword, formUsername),
      company: formRole === 'client' && !formClientId ? 'Choisissez l’entreprise cliente' : '',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const linkedCompany =
      formRole === 'client'
        ? clientCompanies.find((c) => c.id === formClientId)
        : undefined;

    if (editingUser) {
      updatePlatformUser(editingUser.id, {
        name: formName.trim(),
        email: formEmail.trim(),
        phone: formPhone.trim(),
        role: formRole,
        clientId: linkedCompany?.id,
        companyName: linkedCompany?.name,
        ...(formPassword ? { password: formPassword } : {}),
      });
    } else {
      createPlatformUser({
        name: formName.trim(),
        email: formEmail.trim(),
        phone: formPhone.trim(),
        role: formRole,
        status: 'active',
        username: formUsername.trim().toLowerCase(),
        password: formPassword,
        clientId: linkedCompany?.id,
        companyName: linkedCompany?.name,
      });
    }
    setFormOpen(false);
  };

  const handleConfirmToggle = () => {
    if (!confirmToggleUser) return;
    const nextStatus: UserAccountStatus =
      confirmToggleUser.status === 'active' ? 'suspended' : 'active';
    toggleUserStatus(confirmToggleUser.id, nextStatus);
    setConfirmToggleUser(null);
  };

  const renderRoleBadge = (role: UserRole) => {
    if (role === 'admin') return <Badge variant="violet">Admin</Badge>;
    if (role === 'accountant') return <Badge variant="primary">Comptable</Badge>;
    return <Badge variant="neutral">Client</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.adminPages.usersTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.adminPages.usersSubtitle}</p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>{t.adminPages.addUser}</span>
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
            placeholder="Rechercher par nom, e-mail ou entreprise..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
            {(
              [
                { id: 'all', label: t.common.all },
                { id: 'admin', label: 'Admin' },
                { id: 'accountant', label: 'Comptable' },
                { id: 'client', label: 'Client' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRoleFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  roleFilter === opt.id
                    ? 'bg-white text-[#172554] shadow-sm'
                    : 'text-[#64748B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | UserAccountStatus)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Tous statuts</option>
            <option value="active">Actifs</option>
            <option value="suspended">Suspendus</option>
          </select>
        </div>
      </Card>

      {/* Users Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3 text-start">Utilisateur</th>
                <th className="px-4 py-3 text-start">Rôle</th>
                <th className="px-4 py-3 text-start">Rattachement</th>
                <th className="px-4 py-3 text-start">Dernière connexion</th>
                <th className="px-4 py-3 text-start">{t.common.status}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#172554]/10 text-[11px] font-bold text-[#172554]">
                        {user.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <div>
                        <p className="font-semibold text-[#0F172A]">{user.name}</p>
                        <p className="text-[11px] text-[#64748B]">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {renderRoleBadge(user.role)}
                      <select
                        aria-label={`Assigner rôle pour ${user.name}`}
                        value={user.role}
                        onChange={(e) =>
                          updatePlatformUser(user.id, { role: e.target.value as UserRole })
                        }
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#0F172A] focus:outline-none"
                      >
                        <option value="admin">Admin</option>
                        <option value="accountant">Comptable</option>
                        <option value="client">Client</option>
                      </select>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">
                    {user.companyName || (user.role === 'admin' ? 'Plateforme' : 'Cabinet')}
                  </td>
                  <td className="px-4 py-3 text-[#64748B] whitespace-nowrap tabular-nums">
                    {user.lastLogin}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge variant={user.status === 'active' ? 'success' : user.status === 'pending' ? 'warning' : 'danger'}>
                      {user.status === 'active' ? 'Actif' : user.status === 'pending' ? 'Inscription à valider' : 'Suspendu'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => setDetailUser(user)}
                        title="Détails"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => openEditModal(user)}
                        title="Modifier"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setConfirmToggleUser(user)}
                        title={user.status === 'active' ? 'Suspendre' : user.status === 'pending' ? 'Approuver l’inscription' : 'Activer'}
                        className={`rounded-lg p-1.5 ${
                          user.status === 'active'
                            ? 'text-[#DC2626] hover:bg-rose-50'
                            : 'text-[#16A34A] hover:bg-emerald-50'
                        }`}
                      >
                        {user.status === 'active' ? (
                          <Ban className="h-4 w-4" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setDeleteTarget(user);
                          setDeleteTyped('');
                        }}
                        title="Supprimer définitivement"
                        className="rounded-lg p-1.5 text-[#DC2626] hover:bg-rose-50"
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

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingUser ? `Modifier ${editingUser.name}` : t.adminPages.addUser}
        subtitle="Attribution d’un compte et d’un rôle MIZAN AI"
      >
        <form onSubmit={handleSaveUser} noValidate className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Nom complet</label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ex : Prénom Nom"
              maxLength={150}
              aria-invalid={Boolean(errors.name)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
            />
            <FieldError msg={errors.name} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail</label>
              <input
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="nom@entreprise.tn"
                maxLength={180}
                aria-invalid={Boolean(errors.email)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
              <FieldError msg={errors.email} />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Téléphone</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={formPhone}
                onChange={(e) => setFormPhone(formatPhoneInput(e.target.value))}
                placeholder="+216 XX XXX XXX"
                aria-invalid={Boolean(errors.phone)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
              <FieldError msg={errors.phone} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Identifiant de connexion</label>
              <input
                type="text"
                required={!editingUser}
                disabled={Boolean(editingUser)}
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))}
                placeholder="ex : prenom.nom"
                maxLength={64}
                autoComplete="off"
                aria-invalid={Boolean(errors.username)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <FieldError msg={errors.username} />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                {editingUser ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe'}
              </label>
              <div className="flex gap-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required={!editingUser}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={editingUser ? 'Laisser vide pour garder l’actuel' : '10 caractères, lettre + chiffre'}
                  maxLength={128}
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.password)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setFormPassword(generatePassword());
                    setShowPassword(true);
                  }}
                  title="Générer un mot de passe fort"
                  className="shrink-0 rounded-xl border border-slate-200 px-2.5 font-semibold text-[#172554] hover:bg-slate-50"
                >
                  Générer
                </button>
              </div>
              {formPassword && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={`h-1 flex-1 rounded-full ${
                          i < passwordStrength(formPassword)
                            ? passwordStrength(formPassword) >= 3 ? 'bg-[#16A34A]' : 'bg-amber-400'
                            : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="text-[11px] text-[#64748B] hover:underline">
                    {showPassword ? 'Masquer' : 'Afficher'}
                  </button>
                </div>
              )}
              <FieldError msg={errors.password} />
              {!editingUser && (
                <p className="mt-1 text-[11px] text-[#64748B]">À transmettre à l’utilisateur ; seule une empreinte (argon2) est stockée.</p>
              )}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Rôle</label>
            <select
              value={formRole}
              onChange={(e) => setFormRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
            >
              <option value="admin">Admin</option>
              <option value="accountant">Comptable</option>
              <option value="client">Client</option>
            </select>
          </div>

          {formRole === 'client' && (
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Entreprise cliente rattachée
              </label>
              <select
                value={formClientId}
                onChange={(e) => setFormClientId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
              >
                {clientCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.matriculeFiscal})
                  </option>
                ))}
              </select>
              <FieldError msg={errors.company} />
            </div>
          )}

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

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        title={detailUser?.name || ''}
        subtitle={detailUser?.email}
      >
        {detailUser && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Rôle</p>
                <div className="mt-1">{renderRoleBadge(detailUser.role)}</div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Statut</p>
                <div className="mt-1">
                  <Badge variant={detailUser.status === 'active' ? 'success' : 'danger'}>
                    {detailUser.status === 'active' ? 'Actif' : 'Suspendu'}
                  </Badge>
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Téléphone</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{detailUser.phone}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Créé le</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{detailUser.createdAt}</p>
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70 flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#7C3AED]" />
              <span>
                Dernière connexion enregistrée : <strong>{detailUser.lastLogin}</strong>
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Destructive Action Confirmation Modal */}
      <Modal
        open={Boolean(confirmToggleUser)}
        onClose={() => setConfirmToggleUser(null)}
        title={
          confirmToggleUser?.status === 'active'
            ? 'Confirmer la suspension du compte'
            : 'Confirmer la réactivation du compte'
        }
        subtitle="Cette action modifie immédiatement l’accès au portail."
      >
        {confirmToggleUser && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 flex items-center gap-2.5">
              <Users className="h-4 w-4 text-[#172554]" />
              <div>
                <p className="font-semibold text-[#0F172A]">{confirmToggleUser.name}</p>
                <p className="text-[#64748B]">{confirmToggleUser.email}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmToggleUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
              >
                {t.documents.cancel}
              </button>
              <button
                onClick={handleConfirmToggle}
                className={`rounded-xl px-4 py-2 font-semibold text-white ${
                  confirmToggleUser.status === 'active'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#16A34A] hover:bg-[#15803D]'
                }`}
              >
                {confirmToggleUser.status === 'active' ? 'Suspendre' : confirmToggleUser.status === 'pending' ? 'Approuver' : 'Activer'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Supprimer définitivement le compte"
        subtitle="Action irréversible, possible même pour un compte suspendu"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-[#991B1B]">
              <p className="font-semibold">
                {deleteTarget.name} · <span className="font-mono">{deleteTarget.id}</span>
              </p>
              {deleteTarget.role === 'client' ? (
                <ul className="mt-2 list-disc space-y-0.5 ps-4">
                  <li>
                    La société <strong>{deleteTarget.companyName || deleteTarget.clientId}</strong> et tous ses comptes
                    clients
                  </li>
                  <li>Demandes, dossiers, documents, factures, alertes, notes internes et messages</li>
                  <li>Fichiers d’origine et valeurs masquées conservés dans le coffre (passerelle)</li>
                  <li>Notifications et rattachements aux comptables</li>
                </ul>
              ) : (
                <p className="mt-2">Le compte, ses notifications et ses rattachements aux dossiers clients.</p>
              )}
              <p className="mt-2 text-[#64748B]">Le journal d’audit est conservé (obligation de traçabilité) : il garde qui a supprimé quoi et quand.</p>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F172A]">
                Pour confirmer, saisissez l’identifiant <span className="font-mono">{deleteTarget.id}</span>
              </label>
              <input
                value={deleteTyped}
                onChange={(e) => setDeleteTyped(e.target.value)}
                autoComplete="off"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
              >
                {t.documents.cancel}
              </button>
              <button
                disabled={deleteTyped !== deleteTarget.id || deleting}
                onClick={async () => {
                  setDeleting(true);
                  await deleteUser(deleteTarget.id);
                  setDeleting(false);
                  setDeleteTarget(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2 font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> {deleting ? 'Suppression…' : 'Supprimer définitivement'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
