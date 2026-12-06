import React, { useState } from 'react';
import { formatPhoneInput, phoneError } from '../../utils/validation';
import {
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ONBOARDING_DOC_TEMPLATES } from '../../data/constants';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import type {
  ClientCompanyStatus,
  OnboardingDocType,
  OnboardingDocumentStatus,
} from '../../types';

interface ClientOnboardingWizardModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'admin' | 'accountant';
  fixedAccountantId?: string;
}

export const ClientOnboardingWizardModal: React.FC<ClientOnboardingWizardModalProps> = ({
  open,
  onClose,
  mode,
  fixedAccountantId,
}) => {
  const { accountants, onboardNewClientCompany, addToast } = useApp();

  const defaultAccountantId =
    mode === 'accountant' && fixedAccountantId
      ? fixedAccountantId
      : accountants[0]?.id || '';

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [name, setName] = useState('');
  const [legalStatus, setLegalStatus] = useState<'SARL' | 'SUARL' | 'SA' | 'Personne physique'>(
    'SARL'
  );
  const [matriculeFiscal, setMatriculeFiscal] = useState('1820411/G/M/000');
  const [taxRegime, setTaxRegime] = useState('Régime réel · TVA 19%');
  const [rneNumber, setRneNumber] = useState('B0182042026');
  const [sector, setSector] = useState('Services & Conseil');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+216 ');
  const [address, setAddress] = useState('Rue du Lac Léman, Immeuble Carthage');
  const [city, setCity] = useState('Tunis — Les Berges du Lac');
  const [assignedAccountantId, setAssignedAccountantId] = useState(defaultAccountantId);
  const [status, setStatus] = useState<ClientCompanyStatus>('pending_onboarding');
  const [monthlyVolumeTnd, setMonthlyVolumeTnd] = useState(25000);

  const [docChecklist, setDocChecklist] = useState<
    Record<OnboardingDocType, { status: OnboardingDocumentStatus; fileName?: string }>
  >({
    patente: { status: 'recu', fileName: 'Patente_2026.pdf' },
    statuts: { status: 'recu', fileName: 'Statuts_Signes.pdf' },
    cin_dirigeant: { status: 'a_verifier', fileName: 'CIN_Gerant.pdf' },
    contrat_location: { status: 'a_fournir' },
    extrait_rne: { status: 'valide', fileName: 'Extrait_RNE_2026.pdf' },
    attestation_cnss: { status: 'a_fournir' },
  });
  const [clientAccountName, setClientAccountName] = useState('');
  const [clientAccountEmail, setClientAccountEmail] = useState('');
  const [clientAccountPhone, setClientAccountPhone] = useState('+216 ');
  const [clientAccountPassword, setClientAccountPassword] = useState('');

  const resolvedAccountantId =
    mode === 'accountant' && fixedAccountantId ? fixedAccountantId : assignedAccountantId;

  const getAccountantName = (id: string) =>
    accountants.find((a) => a.id === id)?.name || 'Non assigné';

  const resetAndClose = () => {
    setWizardStep(1);
    setName('');
    setContactPerson('');
    setEmail('');
    setClientAccountName('');
    setClientAccountEmail('');
    onClose();
  };

  const handleFinishWizard = () => {
    if (!name.trim() || !matriculeFiscal.trim()) {
      addToast({ type: 'error', title: 'Raison sociale et Matricule Fiscal obligatoires' });
      setWizardStep(1);
      return;
    }
    const resolvedEmail = (clientAccountEmail || email).trim();
    if (!resolvedEmail) {
      addToast({ type: 'error', title: 'E-mail de connexion client requis' });
      setWizardStep(4);
      return;
    }
    onboardNewClientCompany({
      company: {
        name: name.trim(),
        legalStatus,
        matriculeFiscal: matriculeFiscal.trim(),
        taxRegime: taxRegime.trim(),
        rneNumber: rneNumber.trim(),
        sector: sector.trim(),
        contactPerson: contactPerson.trim() || clientAccountName.trim(),
        email: email.trim() || clientAccountEmail.trim(),
        phone: phone.trim() || clientAccountPhone.trim(),
        address: address.trim(),
        city: city.trim(),
        assignedAccountantId: resolvedAccountantId,
        status,
        monthlyVolumeTnd: Number(monthlyVolumeTnd) || 0,
      },
      docStatuses: docChecklist,
      clientAccount: {
        name: (clientAccountName || contactPerson || name).trim(),
        email: resolvedEmail,
        phone: (clientAccountPhone || phone).trim(),
        password: clientAccountPassword.trim(), // empty: the app generates one and shows it once
      },
    });
    resetAndClose();
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Assistant d'Onboarding Client Tunisien"
      subtitle={`Étape ${wizardStep} sur 5 — Création dossier société, pièces légales, comptable et accès client`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {[
            { s: 1, label: '1. Entreprise' },
            { s: 2, label: '2. Dossier légal' },
            { s: 3, label: '3. Comptable' },
            { s: 4, label: '4. Compte client' },
            { s: 5, label: '5. Checklist' },
          ].map((item) => (
            <button
              key={item.s}
              type="button"
              onClick={() => {
                if (item.s > 1 && (!name.trim() || !matriculeFiscal.trim())) {
                  addToast({
                    type: 'warning',
                    title: 'Complétez d’abord l’étape 1',
                    description: 'Raison sociale et Matricule Fiscal requis.',
                  });
                  return;
                }
                setWizardStep(item.s as 1 | 2 | 3 | 4 | 5);
              }}
              className={`rounded-xl px-2 py-2 text-[11px] font-semibold transition-all text-center ${
                wizardStep === item.s
                  ? 'bg-[#172554] text-white shadow-sm'
                  : wizardStep > item.s
                  ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200'
                  : 'bg-slate-100 text-[#64748B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {wizardStep === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Raison sociale *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Carthage Innovation SARL"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Forme juridique</label>
              <select
                value={legalStatus}
                onChange={(e) =>
                  setLegalStatus(e.target.value as 'SARL' | 'SUARL' | 'SA' | 'Personne physique')
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              >
                <option value="SARL">SARL</option>
                <option value="SUARL">SUARL</option>
                <option value="SA">SA</option>
                <option value="Personne physique">Personne physique (Patente)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Matricule Fiscal *</label>
              <input
                type="text"
                value={matriculeFiscal}
                onChange={(e) => setMatriculeFiscal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Numéro RNE</label>
              <input
                type="text"
                value={rneNumber}
                onChange={(e) => setRneNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Régime fiscal</label>
              <input
                type="text"
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Secteur d'activité</label>
              <input
                type="text"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Adresse siège social</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Ville / Gouvernorat</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Contact / Dirigeant</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => {
                  setContactPerson(e.target.value);
                  if (!clientAccountName) setClientAccountName(e.target.value);
                }}
                placeholder="Nom et prénom"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail entreprise</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (!clientAccountEmail) setClientAccountEmail(e.target.value);
                }}
                placeholder="direction@societe.tn"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Téléphone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                inputMode="numeric"
                placeholder="+216 XX XXX XXX"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
              {phoneError(phone, false) && <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{phoneError(phone, false)}</p>}
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Volume mensuel estimé (TND)</label>
              <input
                type="number"
                min={0}
                value={monthlyVolumeTnd}
                onChange={(e) => setMonthlyVolumeTnd(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
          </div>
        )}

        {wizardStep === 2 && (
          <div className="space-y-2.5">
            <p className="text-[#475569]">
              Configurez le statut initial des 6 pièces légales tunisiennes requises pour l'ouverture du dossier :
            </p>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {ONBOARDING_DOC_TEMPLATES.map((tpl) => {
                const current = docChecklist[tpl.docType];
                return (
                  <div key={tpl.docType} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3">
                    <div>
                      <p className="font-semibold text-[#0F172A]">{tpl.label}</p>
                      <p className="text-[11px] text-[#64748B]">Pièce légale tunisienne obligatoire</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-[#172554] hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{current.fileName || 'Joindre PDF'}</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setDocChecklist((prev) => ({
                                ...prev,
                                [tpl.docType]: { status: 'recu', fileName: file.name },
                              }));
                            }
                          }}
                        />
                      </label>
                      <select
                        value={current.status}
                        onChange={(e) =>
                          setDocChecklist((prev) => ({
                            ...prev,
                            [tpl.docType]: {
                              ...prev[tpl.docType],
                              status: e.target.value as OnboardingDocumentStatus,
                            },
                          }))
                        }
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#172554]"
                      >
                        <option value="a_fournir">À fournir</option>
                        <option value="recu">Reçu</option>
                        <option value="a_verifier">À vérifier</option>
                        <option value="valide">Validé</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {wizardStep === 3 && (
          <div className="space-y-3">
            {mode === 'accountant' ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[#172554]">
                  <Lock className="h-4 w-4 text-[#3B82F6]" />
                  <span>Affectation automatique à votre portefeuille comptable</span>
                </div>
                <p className="text-[#475569]">
                  En tant que comptable connecté, ce nouveau dossier est automatiquement assigné à{' '}
                  <strong className="text-[#172554]">{getAccountantName(resolvedAccountantId)}</strong>. Seul l'administrateur peut transférer un client vers un autre comptable.
                </p>
              </div>
            ) : (
              <>
                <p className="text-[#475569]">
                  Sélectionnez l'expert-comptable ou gestionnaire de dossier référent pour cette entreprise :
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {accountants.map((acc) => {
                    const selected = resolvedAccountantId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setAssignedAccountantId(acc.id)}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition-all ${
                          selected
                            ? 'border-[#3B82F6] bg-blue-50/60 ring-1 ring-[#3B82F6]'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#172554] font-semibold text-white">
                          {acc.name
                            .split(' ')
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                            <span>{acc.name}</span>
                            {selected && <CheckCircle2 className="h-3.5 w-3.5 text-[#3B82F6]" />}
                          </p>
                          <p className="text-[11px] text-[#64748B]">{acc.specialty}</p>
                          <p className="mt-1 text-[11px] font-medium text-[#172554] flex items-center gap-1">
                            <Briefcase className="h-3 w-3" /> {acc.assignedClientIds.length} dossiers gérés
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {wizardStep === 4 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] text-[#172554]">
              Les clients ne s'inscrivent pas librement. Créez ici les identifiants initiaux du dirigeant pour qu'il puisse accéder à son Portail Client dès validation.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Nom de l'utilisateur client</label>
                <input
                  type="text"
                  value={clientAccountName}
                  onChange={(e) => setClientAccountName(e.target.value)}
                  placeholder={contactPerson || 'Nom du dirigeant'}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">E-mail de connexion client</label>
                <input
                  type="email"
                  value={clientAccountEmail}
                  onChange={(e) => setClientAccountEmail(e.target.value)}
                  placeholder={email || 'client@societe.tn'}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Téléphone</label>
                <input
                  type="text"
                  value={clientAccountPhone}
                  onChange={(e) => setClientAccountPhone(formatPhoneInput(e.target.value))}
                  inputMode="numeric"
                  placeholder="+216 XX XXX XXX"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
                />
                {phoneError(clientAccountPhone, false) && <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{phoneError(clientAccountPhone, false)}</p>}
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1 flex items-center gap-1">
                  <KeyRound className="h-3.5 w-3.5 text-[#3B82F6]" /> Mot de passe initial (10 caractères min., vide = généré)
                </label>
                <input
                  type="text"
                  value={clientAccountPassword}
                  autoComplete="new-password"
                  onChange={(e) => setClientAccountPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A]"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Statut initial du dossier</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientCompanyStatus)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              >
                <option value="pending_onboarding">En onboarding (collecte juridique)</option>
                <option value="active">Actif immédiatement</option>
              </select>
            </div>
          </div>
        )}

        {wizardStep === 5 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-[11px] text-[#64748B]">Entreprise</p>
                <p className="font-semibold text-[#0F172A]">{name || 'Nouvelle entreprise'} ({legalStatus})</p>
                <p className="font-mono text-[11px] text-[#172554]">{matriculeFiscal} · RNE {rneNumber}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#64748B]">Comptable & Accès Client</p>
                <p className="font-semibold text-[#0F172A]">{getAccountantName(resolvedAccountantId)}</p>
                <p className="text-[11px] text-[#3B82F6]">{clientAccountEmail || email}</p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="font-semibold text-[#0F172A] mb-2">Checklist d'Onboarding (6 pièces légales + arborescence GED)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ONBOARDING_DOC_TEMPLATES.map((tpl) => {
                  const st = docChecklist[tpl.docType].status;
                  return (
                    <div key={tpl.docType} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                      <span className="font-medium text-[#0F172A]">{tpl.label}</span>
                      <Badge
                        variant={
                          st === 'valide'
                            ? 'success'
                            : st === 'recu'
                            ? 'primary'
                            : st === 'a_verifier'
                            ? 'violet'
                            : 'warning'
                        }
                      >
                        {st === 'valide'
                          ? 'Validé'
                          : st === 'recu'
                          ? 'Reçu'
                          : st === 'a_verifier'
                          ? 'À vérifier'
                          : 'À fournir'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => (wizardStep > 1 ? setWizardStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5) : resetAndClose())}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-[#475569] hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{wizardStep === 1 ? 'Annuler' : 'Précédent'}</span>
          </button>

          {wizardStep < 5 ? (
            <button
              type="button"
              onClick={() => {
                if (wizardStep === 1 && (!name.trim() || !matriculeFiscal.trim())) {
                  addToast({
                    type: 'error',
                    title: 'Champs obligatoires manquants',
                    description: 'Veuillez saisir la raison sociale et le Matricule Fiscal.',
                  });
                  return;
                }
                if (wizardStep === 4 && !(clientAccountEmail || email).trim()) {
                  addToast({
                    type: 'error',
                    title: 'E-mail de connexion requis',
                    description: 'Veuillez indiquer l’adresse e-mail du compte client.',
                  });
                  return;
                }
                setWizardStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              <span>Suivant</span>
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishWizard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Finaliser l'onboarding</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
