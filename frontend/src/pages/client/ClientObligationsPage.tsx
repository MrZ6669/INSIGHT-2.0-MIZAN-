import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileCheck2,
  FolderOpen,
  Landmark,
  Receipt,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MONTHS_FR } from '../../data/constants';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatTND } from '../../utils/formatters';
import type { MonthlySubCategory, MonthlyWorkflowStage, RootFolderKey } from '../../types';

const CLIENT_WORKFLOW_STEPS: { stage: MonthlyWorkflowStage; label: string }[] = [
  { stage: 1, label: 'En attente de vos pièces' },
  { stage: 2, label: 'Documents reçus' },
  { stage: 3, label: 'Analyse en cours' },
  { stage: 4, label: 'Vérification comptable' },
  { stage: 5, label: 'Préparation déclaration' },
  { stage: 6, label: 'Déclaration finalisée' },
  { stage: 7, label: 'Paiement enregistré' },
];

const UPLOAD_CATEGORIES: {
  key: MonthlySubCategory;
  folderKey: RootFolderKey;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    key: 'factures_achat',
    folderKey: '02_comptabilite_mensuelle',
    label: "Factures d'achat",
    desc: 'Factures fournisseurs, frais généraux, douane',
    icon: Receipt,
  },
  {
    key: 'factures_vente',
    folderKey: '02_comptabilite_mensuelle',
    label: 'Factures de vente',
    desc: 'Factures émises aux clients du mois',
    icon: FileCheck2,
  },
  {
    key: 'releves_bancaires',
    folderKey: '02_comptabilite_mensuelle',
    label: 'Relevés bancaires',
    desc: 'Extraits de vos comptes bancaires (PDF)',
    icon: Landmark,
  },
  {
    key: 'retenues_source',
    folderKey: '03_retenues_source',
    label: 'Retenues à la source',
    desc: 'Certificats RS achats & attestations RS clients',
    icon: ShieldCheck,
  },
];

export const ClientObligationsPage: React.FC = () => {
  const {
    language,
    currentUser,
    onboardingDocs,
    clientFiles,
    accountingPeriods,
    accountingTasks,
    missingDocRequests,
    uploadClientFile,
    updateOnboardingDocStatus,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const [selectedYear, setSelectedYear] = useState(2026);
  const [selectedMonth, setSelectedMonth] = useState(11);

  const myOnboarding = useMemo(
    () => onboardingDocs.filter((d) => d.clientId === clientId),
    [onboardingDocs, clientId]
  );

  const myPeriod = useMemo(
    () =>
      accountingPeriods.find(
        (p) => p.clientId === clientId && p.year === selectedYear && p.month === selectedMonth
      ),
    [accountingPeriods, clientId, selectedYear, selectedMonth]
  );

  const myMonthFiles = useMemo(
    () =>
      clientFiles.filter(
        (f) =>
          f.clientId === clientId &&
          f.clientVisible &&
          f.year === selectedYear &&
          f.month === selectedMonth
      ),
    [clientFiles, clientId, selectedYear, selectedMonth]
  );

  const myMissing = useMemo(
    () => missingDocRequests.filter((m) => m.clientId === clientId && m.status === 'pending'),
    [missingDocRequests, clientId]
  );

  const myObligations = useMemo(
    () => accountingTasks.filter((t) => t.clientId === clientId),
    [accountingTasks, clientId]
  );

  const currentStage = myPeriod?.workflowStage || 1;
  const validatedLegalCount = myOnboarding.filter((d) => d.status === 'valide').length;

  const handleMonthlyUpload = (
    cat: (typeof UPLOAD_CATEGORIES)[number],
    file?: File | null
  ) => {
    const fileName =
      file?.name ||
      `${cat.key}_${MONTHS_FR[selectedMonth - 1]}_${selectedYear}.pdf`;
    const ext = fileName.split('.').pop()?.toUpperCase();
    const fileType = ext === 'CSV' || ext === 'PNG' || ext === 'JPG' ? ext : 'PDF';
    const fileSize = file ? `${Math.max(18, Math.round(file.size / 1024))} Ko` : '310 Ko';

    uploadClientFile({
      realFile: file ?? undefined,
      clientId,
      folderKey: cat.folderKey,
      subCategoryLabel:
        cat.key === 'retenues_source' ? 'Attestations et justificatifs' : cat.label,
      monthlyCategory: cat.key,
      year: selectedYear,
      month: selectedMonth,
      fileName,
      fileType,
      fileSize,
      clientVisible: true,
    });
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header + Period Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Mes obligations & dépôt comptable
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Déposez vos pièces mensuelles, complétez votre dossier juridique et suivez l'avancement de vos déclarations.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Calendar className="h-4 w-4 text-[#3B82F6]" />
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-[#172554]"
          >
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-[#172554]"
          >
            {MONTHS_FR.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Monthly Progress Stepper (Client-safe view, no internal notes) */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Avancement comptable — {MONTHS_FR[selectedMonth - 1]} {selectedYear}
            </h2>
            <p className="text-xs text-[#64748B]">
              Suivi en temps réel transmis par votre cabinet comptable
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Badge
              variant={
                myPeriod?.declarationStatus === 'deposee' || myPeriod?.declarationStatus === 'payee'
                  ? 'success'
                  : myPeriod?.declarationStatus === 'prete'
                  ? 'violet'
                  : 'primary'
              }
            >
              Déclaration :{' '}
              {myPeriod?.declarationStatus === 'payee'
                ? 'Payée'
                : myPeriod?.declarationStatus === 'deposee'
                ? 'Déposée'
                : myPeriod?.declarationStatus === 'prete'
                ? 'Prête'
                : myPeriod?.declarationStatus === 'en_preparation'
                ? 'En préparation'
                : 'En attente de pièces'}
            </Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {CLIENT_WORKFLOW_STEPS.map((st) => {
            const completed = currentStage > st.stage;
            const current = currentStage === st.stage;
            return (
              <div
                key={st.stage}
                className={`rounded-xl border p-2.5 text-xs ${
                  current
                    ? 'border-[#3B82F6] bg-[#172554] text-white'
                    : completed
                    ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                    : 'border-slate-200 bg-[#F8FAFC] text-[#64748B]'
                }`}
              >
                <p className="text-[10px] font-bold uppercase opacity-80">Étape {st.stage}</p>
                <p className="mt-1 font-semibold leading-snug">{st.label}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Monthly Upload Buckets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {UPLOAD_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const catFiles = myMonthFiles.filter((f) => f.monthlyCategory === cat.key);
          return (
            <Card key={cat.key} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3B82F6]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">{cat.label}</h3>
                    <p className="text-xs text-[#64748B]">{cat.desc}</p>
                  </div>
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Déposer</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => handleMonthlyUpload(cat, e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                {catFiles.length === 0 ? (
                  <p className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-[#64748B]">
                    Aucun fichier déposé pour {MONTHS_FR[selectedMonth - 1]} {selectedYear}.
                  </p>
                ) : (
                  catFiles.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0F172A]">{f.fileName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {f.uploadDate} · {f.fileSize}
                          {typeof f.amountTnd === 'number'
                            ? ` · ${formatTND(f.amountTnd, language)}`
                            : ''}
                        </p>
                      </div>
                      <Badge variant={f.status === 'validated' ? 'success' : 'primary'}>
                        {f.status === 'validated' ? 'Validé' : 'Reçu'}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Onboarding Legal Checklist & Pending Missing Docs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Dossier Juridique d'Onboarding
              </h2>
              <p className="text-xs text-[#64748B]">
                {validatedLegalCount}/{myOnboarding.length || 6} pièces validées par votre cabinet
              </p>
            </div>
            <FolderOpen className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {myOnboarding.map((doc) => (
              <div key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A]">{doc.label}</p>
                  <p className="text-[11px] text-[#64748B] truncate">
                    {doc.fileName || 'Pièce à fournir'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={
                      doc.status === 'valide'
                        ? 'success'
                        : doc.status === 'a_verifier'
                        ? 'violet'
                        : doc.status === 'recu'
                        ? 'primary'
                        : 'warning'
                    }
                  >
                    {doc.status === 'valide'
                      ? 'Validé'
                      : doc.status === 'a_verifier'
                      ? 'En vérification'
                      : doc.status === 'recu'
                      ? 'Reçu'
                      : 'À fournir'}
                  </Badge>
                  {doc.status !== 'valide' && (
                    <label className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-[#172554] hover:bg-slate-50">
                      Déposer
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          const fname = f?.name || `${doc.docType}.pdf`;
                          updateOnboardingDocStatus(doc.id, 'recu', fname);
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-[#D97706]" />
              Pièces manquantes & Échéances
            </h2>
            <p className="text-xs text-[#64748B]">
              Éléments demandés par votre comptable et obligations planifiées
            </p>
          </div>

          {myMissing.length > 0 ? (
            <div className="space-y-2 text-xs">
              {myMissing.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5"
                >
                  <p className="font-semibold text-[#0F172A]">{m.documentName}</p>
                  <p className="text-[11px] text-[#475569] mt-0.5">{m.reason}</p>
                  {m.deadline && (
                    <p className="text-[11px] font-semibold text-amber-800 mt-1">
                      Échéance souhaitée : {m.deadline}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-[#16A34A] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>Aucune pièce manquante en attente !</span>
            </div>
          )}

          <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
            <p className="font-semibold text-[#0F172A]">Calendrier de vos déclarations</p>
            {myObligations.map((ob) => (
              <div
                key={ob.id}
                className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 border border-slate-100"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{ob.obligationLabel}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {ob.periodLabel} · Échéance {ob.dueDate}
                  </p>
                </div>
                <Badge
                  variant={
                    ob.status === 'termine'
                      ? 'success'
                      : ob.status === 'en_retard'
                      ? 'danger'
                      : 'primary'
                  }
                >
                  {ob.status === 'termine'
                    ? 'Clôturée'
                    : ob.status === 'en_retard'
                    ? 'Urgente'
                    : 'En suivi'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
