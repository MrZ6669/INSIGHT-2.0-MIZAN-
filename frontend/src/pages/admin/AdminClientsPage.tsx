import React, { useMemo, useState } from 'react';
import { formatPhoneInput, phoneError } from '../../utils/validation';
import {
  Building2,
  Edit3,
  Eye,
  FileCheck2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ClientOnboardingWizardModal } from '../../components/clients/ClientOnboardingWizardModal';
import { formatTND } from '../../utils/formatters';
import type {
  ClientCompany,
  ClientCompanyStatus,
  OnboardingDocumentStatus,
} from '../../types';

export const AdminClientsPage: React.FC = () => {
  const {
    t,
    language,
    clientCompanies,
    accountants,
    onboardingDocs,
    updateOnboardingDocStatus,
    updateClientCompany,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientCompanyStatus>('all');
  const [accountantFilter, setAccountantFilter] = useState<string>('all');
  const [detailCompany, setDetailCompany] = useState<ClientCompany | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editing, setEditing] = useState<ClientCompany | null>(null);

  const [name, setName] = useState('');
  const [legalStatus, setLegalStatus] = useState<'SARL' | 'SUARL' | 'SA' | 'Personne physique'>('SARL');
  const [matriculeFiscal, setMatriculeFiscal] = useState('');
  const [taxRegime, setTaxRegime] = useState('Régime réel · TVA 19%');
  const [rneNumber, setRneNumber] = useState('');
  const [sector, setSector] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+216 ');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Tunis');
  const [assignedAccountantId, setAssignedAccountantId] = useState(accountants[0]?.id || '');
  const [status, setStatus] = useState<ClientCompanyStatus>('active');
  const [monthlyVolumeTnd, setMonthlyVolumeTnd] = useState(25000);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientCompanies.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (accountantFilter !== 'all' && c.assignedAccountantId !== accountantFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.matriculeFiscal.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
      );
    });
  }, [clientCompanies, statusFilter, accountantFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setWizardOpen(true);
  };

  const openEdit = (comp: ClientCompany) => {
    setEditing(comp);
    setName(comp.name);
    setLegalStatus(comp.legalStatus || 'SARL');
    setMatriculeFiscal(comp.matriculeFiscal);
    setTaxRegime(comp.taxRegime);
    setRneNumber(comp.rneNumber);
    setSector(comp.sector);
    setContactPerson(comp.contactPerson);
    setEmail(comp.email);
    setPhone(comp.phone);
    setAddress(comp.address || '');
    setCity(comp.city);
    setAssignedAccountantId(comp.assignedAccountantId);
    setStatus(comp.status);
    setMonthlyVolumeTnd(comp.monthlyVolumeTnd);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateClientCompany(editing.id, {
      name: name.trim(),
      legalStatus,
      matriculeFiscal: matriculeFiscal.trim(),
      taxRegime: taxRegime.trim(),
      rneNumber: rneNumber.trim(),
      sector: sector.trim(),
      contactPerson: contactPerson.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      assignedAccountantId,
      status,
      monthlyVolumeTnd: Number(monthlyVolumeTnd) || 0,
    });
    setFormOpen(false);
  };

  const getOnboardingProgress = (companyId: string) => {
    const docs = onboardingDocs.filter((d) => d.clientId === companyId);
    if (docs.length === 0) return { done: 0, total: 6, pct: 0 };
    const done = docs.filter((d) => d.status === 'valide').length;
    return { done, total: docs.length, pct: Math.round((done / docs.length) * 100) };
  };

  const getAccountantName = (id: string) =>
    accountants.find((a) => a.id === id)?.name || 'Non assigné';

  const renderStatus = (st: ClientCompanyStatus) => {
    if (st === 'active') return <Badge variant="success">Actif</Badge>;
    if (st === 'pending_onboarding') return <Badge variant="warning">Onboarding</Badge>;
    return <Badge variant="danger">Suspendu</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.adminPages.clientsTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.adminPages.clientsSubtitle}</p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>{t.adminPages.addClient}</span>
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
            placeholder="Rechercher entreprise, Matricule Fiscal, secteur, contact..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={accountantFilter}
            onChange={(e) => setAccountantFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Tous les comptables</option>
            {accountants.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ClientCompanyStatus)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">Tous statuts</option>
            <option value="active">Actifs</option>
            <option value="pending_onboarding">Onboarding</option>
            <option value="suspended">Suspendus</option>
          </select>
        </div>
      </Card>

      {/* Companies Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3 text-start">Entreprise</th>
                <th className="px-4 py-3 text-start">Matricule Fiscal & RNE</th>
                <th className="px-4 py-3 text-start">Secteur</th>
                <th className="px-4 py-3 text-start">Contact</th>
                <th className="px-4 py-3 text-start">Comptable assigné</th>
                <th className="px-4 py-3 text-start">Onboarding</th>
                <th className="px-4 py-3 text-end">Volume mensuel</th>
                <th className="px-4 py-3 text-start">{t.common.status}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((comp) => (
                <tr key={comp.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{comp.name}</p>
                    <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {comp.city}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-mono font-semibold text-[#172554]">{comp.matriculeFiscal}</p>
                    <p className="text-[11px] text-[#64748B]">
                      RNE {comp.rneNumber} · {comp.taxRegime}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[#0F172A]">{comp.sector}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0F172A]">{comp.contactPerson}</p>
                    <p className="text-[11px] text-[#64748B]">{comp.email}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#172554] whitespace-nowrap">
                    {getAccountantName(comp.assignedAccountantId)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {(() => {
                      const prog = getOnboardingProgress(comp.id);
                      return (
                        <div className="w-28">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-[#475569] mb-1">
                            <span>{prog.done}/{prog.total} docs</span>
                            <span>{prog.pct}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                prog.pct === 100 ? 'bg-[#16A34A]' : 'bg-[#3B82F6]'
                              }`}
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums whitespace-nowrap">
                    {formatTND(comp.monthlyVolumeTnd, language)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{renderStatus(comp.status)}</td>
                  <td className="px-4 py-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => setDetailCompany(comp)}
                        title="Détails"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => openEdit(comp)}
                        title="Modifier"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create / Edit Company Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Modifier ${editing.name}` : t.adminPages.addClient}
        subtitle="Référentiel entreprise tunisienne (disponible pour le Portail Client)"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Raison sociale</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Tunis Tech Solutions SARL"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Matricule Fiscal</label>
              <input
                type="text"
                required
                value={matriculeFiscal}
                onChange={(e) => setMatriculeFiscal(e.target.value)}
                placeholder="1234567/A/M/000"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Forme juridique</label>
              <select
                value={legalStatus}
                onChange={(e) =>
                  setLegalStatus(e.target.value as 'SARL' | 'SUARL' | 'SA' | 'Personne physique')
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
              >
                <option value="SARL">SARL</option>
                <option value="SUARL">SUARL</option>
                <option value="SA">SA</option>
                <option value="Personne physique">Personne physique (Patente)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Adresse siège social</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Régime fiscal</label>
              <input
                type="text"
                required
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Numéro RNE</label>
              <input
                type="text"
                required
                value={rneNumber}
                onChange={(e) => setRneNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Secteur d’activité</label>
              <input
                type="text"
                required
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Ville / Gouvernorat</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Personne de contact</label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail contact</label>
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
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Comptable assigné</label>
              <select
                value={assignedAccountantId}
                onChange={(e) => setAssignedAccountantId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
              >
                {accountants.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Statut du compte</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientCompanyStatus)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
              >
                <option value="active">Actif</option>
                <option value="pending_onboarding">En onboarding</option>
                <option value="suspended">Suspendu</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Volume mensuel estimé (TND)
              </label>
              <input
                type="number"
                min={0}
                value={monthlyVolumeTnd}
                onChange={(e) => setMonthlyVolumeTnd(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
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

      {/* Company Detail Modal */}
      <Modal
        open={Boolean(detailCompany)}
        onClose={() => setDetailCompany(null)}
        title={detailCompany?.name || ''}
        subtitle={detailCompany ? `${detailCompany.sector} · ${detailCompany.city}` : ''}
      >
        {detailCompany && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Matricule Fiscal</p>
                <p className="font-mono font-bold text-[#172554] mt-0.5">
                  {detailCompany.matriculeFiscal}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">RNE / Régime fiscal</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {detailCompany.rneNumber} · {detailCompany.taxRegime}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Comptable assigné</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {getAccountantName(detailCompany.assignedAccountantId)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200/70">
                <p className="text-[#64748B]">Volume mensuel</p>
                <p className="font-semibold text-[#172554] mt-0.5 tabular-nums">
                  {formatTND(detailCompany.monthlyVolumeTnd, language)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                <Building2 className="h-4 w-4 text-[#3B82F6]" />
                <span>Contact principal : {detailCompany.contactPerson}</span>
              </div>
              <div className="flex items-center gap-2 text-[#64748B]">
                <Mail className="h-3.5 w-3.5" />
                <span>{detailCompany.email}</span>
              </div>
              <div className="flex items-center gap-2 text-[#64748B]">
                <Phone className="h-3.5 w-3.5" />
                <span>{detailCompany.phone}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <FileCheck2 className="h-4 w-4 text-[#7C3AED]" />
                  Checklist Dossier Juridique (Onboarding)
                </p>
                <span className="text-[11px] font-semibold text-[#3B82F6]">
                  {getOnboardingProgress(detailCompany.id).done}/
                  {getOnboardingProgress(detailCompany.id).total} validés
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {onboardingDocs
                  .filter((d) => d.clientId === detailCompany.id)
                  .map((doc) => (
                    <div key={doc.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A]">{doc.label}</p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          {doc.fileName || 'Aucun fichier déposé'}
                        </p>
                      </div>
                      <select
                        value={doc.status}
                        onChange={(e) =>
                          updateOnboardingDocStatus(
                            doc.id,
                            e.target.value as OnboardingDocumentStatus,
                            doc.fileName || `${doc.docType}_${detailCompany.name.slice(0, 6)}.pdf`
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-[#172554]"
                      >
                        <option value="a_fournir">À fournir</option>
                        <option value="recu">Reçu</option>
                        <option value="a_verifier">À vérifier</option>
                        <option value="valide">Validé</option>
                      </select>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* 5-Step Client Onboarding Wizard */}
      <ClientOnboardingWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        mode="admin"
      />
    </div>
  );
};
