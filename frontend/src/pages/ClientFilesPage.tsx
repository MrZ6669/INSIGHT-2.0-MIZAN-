import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileText,
  Folder,
  FolderPlus,
  History,
  Layers,
  MapPin,
  Plus,
  Receipt,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTHS_FR, ROOT_CLIENT_FOLDERS } from '../data/constants';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DocumentViewer } from '../components/ui/DocumentViewer';
import { ClientOnboardingWizardModal } from '../components/clients/ClientOnboardingWizardModal';
import {
  InvoiceA4PreviewModal,
  type PrintableDocumentData,
} from '../components/invoicing/InvoiceA4PreviewModal';
import { downloadOriginal, formatTND } from '../utils/formatters';
import type {
  AccountingPeriod,
  ClientCompany,
  ClientFile,
  DocumentStatus,
  MonthlySubCategory,
  MonthlyWorkflowStage,
  OnboardingDocumentStatus,
  RootFolderKey,
  SalesInvoice,
} from '../types';

const WORKFLOW_STAGES: { stage: MonthlyWorkflowStage; label: string }[] = [
  { stage: 1, label: 'En attente des pièces client' },
  { stage: 2, label: 'Documents reçus' },
  { stage: 3, label: 'Analyse IA des documents' },
  { stage: 4, label: 'Vérification comptable' },
  { stage: 5, label: 'Préparation déclaration' },
  { stage: 6, label: 'Déclaration terminée' },
  { stage: 7, label: 'Paiement enregistré' },
];

const MONTHLY_BUCKETS: { key: MonthlySubCategory; label: string }[] = [
  { key: 'factures_achat', label: "Factures d'achat" },
  { key: 'factures_vente', label: 'Factures de vente' },
  { key: 'releves_bancaires', label: 'Relevés bancaires' },
  { key: 'retenues_source', label: 'Retenues à la source' },
  { key: 'pieces_justificatives', label: 'Pièces justificatives' },
];

export const ClientFilesPage: React.FC = () => {
  const {
    language,
    currentUser,
    clientCompanies,
    accountants,
    clientFolders,
    clientFiles,
    onboardingDocs,
    accountingPeriods,
    accountingTasks,
    missingDocRequests,
    salesInvoices,
    getClientInvoicingSettings,
    markInvoiceReviewedByAccountant,
    createClientFolder,
    uploadClientFile,
    renameClientFile,
    deleteClientFile,
    verifyClientFile,
    updateAccountingPeriod,
    updateOnboardingDocStatus,
    requestMissingDocumentFromClient,
    validations,
  } = useApp();

  const myAccountantId = useMemo(() => {
    if (currentUser?.role !== 'accountant') return null;
    return (
      currentUser.accountantId ||
      currentUser.id
    );
  }, [currentUser, accountants]);

  const scopedCompanies = useMemo(() => {
    if (!myAccountantId) return clientCompanies;
    // Same rule as the server: a client with no assigned accountant is visible to every accountant.
    return clientCompanies.filter((c) => {
      const ids = (c as ClientCompany & { accountantIds?: string[] }).accountantIds ?? [];
      return ids.length === 0 || ids.includes(myAccountantId);
    });
  }, [clientCompanies, myAccountantId]);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<SalesInvoice | null>(null);

  // Directory filters
  const [dirSearch, setDirSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientCompany['status']>('all');
  const [accountantFilter, setAccountantFilter] = useState('all');
  const [regimeFilter, setRegimeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'docs' | 'missing' | 'volume'>('name');

  // Selected client workspace
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<'dms' | 'workflow' | 'juridique' | 'ventes' | 'historique'>(
    'dms'
  );

  // DMS navigation state
  const [activeFolderKey, setActiveFolderKey] = useState<RootFolderKey>('02_comptabilite_mensuelle');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(11); // 11 = Novembre
  const [selectedMonthlyCat, setSelectedMonthlyCat] = useState<'all' | MonthlySubCategory>('all');
  const [selectedSubLabel, setSelectedSubLabel] = useState<string>('all');
  const [selectedCustomFolderId, setSelectedCustomFolderId] = useState<string | null>(null);
  const [fileSearch, setFileSearch] = useState('');
  const [fileStatusFilter, setFileStatusFilter] = useState<'all' | DocumentStatus>('all');

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFolderKey, setUploadFolderKey] = useState<RootFolderKey>('02_comptabilite_mensuelle');
  const [uploadMonthlyCat, setUploadMonthlyCat] = useState<MonthlySubCategory>('factures_achat');
  const [uploadSubLabel, setUploadSubLabel] = useState("Factures d'achat");
  const [uploadYear, setUploadYear] = useState(2026);
  const [uploadMonth, setUploadMonth] = useState(11);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadRealFile, setUploadRealFile] = useState<File | null>(null);
  const [uploadFileType, setUploadFileType] = useState<'PDF' | 'PNG' | 'JPG' | 'CSV'>('PDF');
  const [uploadFileSize, setUploadFileSize] = useState('340 Ko');
  const [uploadAmount, setUploadAmount] = useState('');
  const [uploadClientVisible, setUploadClientVisible] = useState(true);

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderParent, setNewFolderParent] = useState<RootFolderKey>('05_etats_financiers');
  const [newFolderName, setNewFolderName] = useState('');

  const [previewFile, setPreviewFile] = useState<ClientFile | null>(null);
  const [renameTarget, setRenameTarget] = useState<ClientFile | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ClientFile | null>(null);

  const [missingModalOpen, setMissingModalOpen] = useState(false);
  const [missingDocName, setMissingDocName] = useState('');
  const [missingDocReason, setMissingDocReason] = useState('');
  const [missingDocDeadline, setMissingDocDeadline] = useState('');
  const [filterPeriodFolders, setFilterPeriodFolders] = useState(false);

  const getAccountantName = (id: string) =>
    accountants.find((a) => a.id === id)?.name || 'Non assigné';

  const getFolderLabel = (key: RootFolderKey) => {
    const f = ROOT_CLIENT_FOLDERS.find((r) => r.key === key);
    if (!f) return key;
    if (language === 'en') return f.labelEn;
    if (language === 'ar') return f.labelAr;
    return f.labelFr;
  };

  const uniqueRegimes = useMemo(
    () => Array.from(new Set(scopedCompanies.map((c) => c.taxRegime))),
    [scopedCompanies]
  );

  const directoryRows = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    const mapped = scopedCompanies
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!myAccountantId && accountantFilter !== 'all' && c.assignedAccountantId !== accountantFilter)
          return false;
        if (regimeFilter !== 'all' && c.taxRegime !== regimeFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.matriculeFiscal.toLowerCase().includes(q) ||
          c.sector.toLowerCase().includes(q) ||
          c.contactPerson.toLowerCase().includes(q)
        );
      })
      .map((company) => {
        const files = clientFiles.filter((f) => f.clientId === company.id);
        const missing = missingDocRequests.filter(
          (m) => m.clientId === company.id && m.status === 'pending'
        ).length;
        const tasks = accountingTasks.filter(
          (tk) => tk.clientId === company.id && tk.status !== 'termine'
        ).length;
        const onb = onboardingDocs.filter((o) => o.clientId === company.id);
        const onbDone = onb.filter((o) => o.status === 'valide').length;
        const lastActivity = files[0]?.uploadDate || company.createdAt;
        return {
          company,
          filesCount: files.length,
          missingCount: missing,
          pendingTasks: tasks,
          onbDone,
          onbTotal: onb.length || 6,
          lastActivity,
        };
      });

    mapped.sort((a, b) => {
      if (sortBy === 'docs') return b.filesCount - a.filesCount;
      if (sortBy === 'missing') return b.missingCount - a.missingCount;
      if (sortBy === 'volume') return b.company.monthlyVolumeTnd - a.company.monthlyVolumeTnd;
      return a.company.name.localeCompare(b.company.name);
    });
    return mapped;
  }, [
    scopedCompanies,
    myAccountantId,
    clientFiles,
    missingDocRequests,
    accountingTasks,
    onboardingDocs,
    dirSearch,
    statusFilter,
    accountantFilter,
    regimeFilter,
    sortBy,
  ]);

  const selectedClient = useMemo(
    () => scopedCompanies.find((c) => c.id === selectedClientId) || null,
    [scopedCompanies, selectedClientId]
  );

  const clientCustomFolders = useMemo(
    () => clientFolders.filter((f) => f.clientId === selectedClientId),
    [clientFolders, selectedClientId]
  );

  const decidedValidations = validations.filter(
    (v) => v.status !== 'pending' && ((v as { clientId?: string }).clientId === selectedClientId || v.client === selectedClient?.name)
  );

  // Deep link from the radar / legal points: /client-files?client=<id>&period=YYYY-MM opens that client and month.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const cid = q.get('client');
    if (!cid || !scopedCompanies.some((c) => c.id === cid)) return;
    setSelectedClientId(cid);
    const per = q.get('period');
    if (per && /^\d{4}-\d{2}$/.test(per)) {
      setActiveFolderKey('02_comptabilite_mensuelle');
      setTimeout(() => { setSelectedYear(Number(per.slice(0, 4))); setSelectedMonth(Number(per.slice(5, 7))); }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedCompanies.length, window.location.search]);

  // Open the monthly folders on the most recent period that actually has documents for this client.
  useEffect(() => {
    if (!selectedClientId) return;
    const periods = clientFiles
      .filter((f) => f.clientId === selectedClientId && f.year && f.month)
      .map((f) => (f.year as number) * 100 + (f.month as number));
    if (periods.length === 0) return;
    const latest = Math.max(...periods);
    setSelectedYear(Math.floor(latest / 100));
    setSelectedMonth(latest % 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClientId]);

  const activeFiles = useMemo(() => {
    if (!selectedClientId) return [];
    const q = fileSearch.trim().toLowerCase();
    return clientFiles.filter((f) => {
      if (f.clientId !== selectedClientId) return false;
      if (f.folderKey !== activeFolderKey) return false;
      if (selectedCustomFolderId && f.customFolderId !== selectedCustomFolderId) return false;
      if (activeFolderKey === '02_comptabilite_mensuelle' && !selectedCustomFolderId) {
        if (f.year && f.year !== selectedYear) return false;
        if (f.month && f.month !== selectedMonth) return false;
        if (selectedMonthlyCat !== 'all' && f.monthlyCategory !== selectedMonthlyCat) return false;
      } else if (!selectedCustomFolderId) {
        if (
          filterPeriodFolders &&
          (activeFolderKey === '03_retenues_source' || activeFolderKey === '04_declarations_fiscales')
        ) {
          if (f.year && f.year !== selectedYear) return false;
          if (f.month && f.month !== selectedMonth) return false;
        }
        if (selectedSubLabel !== 'all' && f.subCategoryLabel !== selectedSubLabel) return false;
      }
      if (fileStatusFilter !== 'all' && f.status !== fileStatusFilter) return false;
      if (!q) return true;
      return (
        f.fileName.toLowerCase().includes(q) ||
        f.subCategoryLabel.toLowerCase().includes(q) ||
        f.uploadedBy.toLowerCase().includes(q)
      );
    });
  }, [
    clientFiles,
    selectedClientId,
    activeFolderKey,
    selectedCustomFolderId,
    selectedYear,
    selectedMonth,
    selectedMonthlyCat,
    selectedSubLabel,
    fileSearch,
    fileStatusFilter,
    filterPeriodFolders,
  ]);

  const currentPeriod: AccountingPeriod | null = useMemo(() => {
    if (!selectedClientId) return null;
    return (
      accountingPeriods.find(
        (p) =>
          p.clientId === selectedClientId && p.year === selectedYear && p.month === selectedMonth
      ) || {
        id: `per-temp-${selectedClientId}-${selectedYear}-${selectedMonth}`,
        clientId: selectedClientId,
        year: selectedYear,
        month: selectedMonth,
        monthLabel: `${MONTHS_FR[selectedMonth - 1]} ${selectedYear}`,
        workflowStage: 1,
        declarationStatus: 'non_demarree',
        paymentStatus: 'non_du',
        updatedAt: '—',
        updatedBy: 'Non initialisé',
      }
    );
  }, [accountingPeriods, selectedClientId, selectedYear, selectedMonth]);

  const monthlyFiles = useMemo(() => {
    if (!selectedClientId) return [];
    return clientFiles.filter(
      (f) =>
        f.clientId === selectedClientId && f.year === selectedYear && f.month === selectedMonth
    );
  }, [clientFiles, selectedClientId, selectedYear, selectedMonth]);

  const openUploadModal = (prefillCat?: MonthlySubCategory) => {
    const cat = prefillCat || 'factures_achat';
    const bucket = MONTHLY_BUCKETS.find((b) => b.key === cat);
    setUploadFolderKey(activeFolderKey);
    setUploadMonthlyCat(cat);
    setUploadSubLabel(
      activeFolderKey === '02_comptabilite_mensuelle'
        ? bucket?.label || "Factures d'achat"
        : ROOT_CLIENT_FOLDERS.find((r) => r.key === activeFolderKey)?.subfolders[0] || 'Document'
    );
    setUploadYear(selectedYear);
    setUploadMonth(selectedMonth);
    setUploadFileName('');
    setUploadRealFile(null);
    setUploadFileType('PDF');
    setUploadFileSize('365 Ko');
    setUploadAmount('');
    setUploadClientVisible(true);
    setUploadOpen(true);
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId || !uploadFileName.trim()) return;
    uploadClientFile({
      clientId: selectedClientId,
      folderKey: uploadFolderKey,
      customFolderId:
        uploadFolderKey === activeFolderKey ? selectedCustomFolderId || undefined : undefined,
      subCategoryLabel: uploadSubLabel,
      monthlyCategory:
        uploadFolderKey === '02_comptabilite_mensuelle' ? uploadMonthlyCat : undefined,
      year:
        uploadFolderKey === '02_comptabilite_mensuelle' ||
        uploadFolderKey === '03_retenues_source' ||
        uploadFolderKey === '04_declarations_fiscales'
          ? uploadYear
          : undefined,
      month:
        uploadFolderKey === '02_comptabilite_mensuelle' ||
        uploadFolderKey === '03_retenues_source' ||
        uploadFolderKey === '04_declarations_fiscales'
          ? uploadMonth
          : undefined,
      fileName: uploadFileName.trim(),
      realFile: uploadRealFile ?? undefined,
      fileType: uploadFileType,
      fileSize: uploadFileSize.trim() || '250 Ko',
      amountTnd: uploadAmount ? Number(uploadAmount) : undefined,
      clientVisible: uploadClientVisible,
    });
    setUploadOpen(false);
  };

  const renderDocStatus = (st: DocumentStatus) => {
    if (st === 'validated' || st === 'analyzed') return <Badge variant="success">Validé</Badge>;
    if (st === 'processing' || st === 'received') return <Badge variant="primary">Reçu</Badge>;
    if (st === 'needs_review') return <Badge variant="violet">À vérifier</Badge>;
    if (st === 'rejected' || st === 'error') return <Badge variant="danger">Rejeté</Badge>;
    return <Badge variant="warning">En attente</Badge>;
  };

  // ==================== DIRECTORY VIEW ====================
  if (!selectedClient) {
    return (
      <div className="space-y-6 animate-fade-slide-up">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              Dossiers Clients & GED Cabinet
            </h1>
            <p className="text-sm text-[#64748B] mt-1">
              Accédez aux espaces documentaires structurés (7 dossiers) et au suivi mensuel de chaque entreprise tunisienne.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-[#172554]">
              {scopedCompanies.length} dossier(s) assigné(s)
            </span>
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-[#3B82F6]">
              {clientFiles.filter((f) => scopedCompanies.some((c) => c.id === f.clientId)).length} pièces archivées
            </span>
            {myAccountantId && (
              <button
                onClick={() => setWizardOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-2 font-semibold text-white hover:bg-[#1E3A8A] shadow-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Nouveau client</span>
              </button>
            )}
          </div>
        </div>

        <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={dirSearch}
              onChange={(e) => setDirSearch(e.target.value)}
              placeholder="Rechercher raison sociale, Matricule Fiscal, secteur, gérant..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ClientCompany['status'])}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium text-[#0F172A]"
            >
              <option value="all">Tous statuts</option>
              <option value="active">Actifs</option>
              <option value="pending_onboarding">En onboarding</option>
              <option value="suspended">Suspendus</option>
            </select>
            {!myAccountantId && (
              <select
                value={accountantFilter}
                onChange={(e) => setAccountantFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium text-[#0F172A]"
              >
                <option value="all">Tous comptables</option>
                {accountants.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={regimeFilter}
              onChange={(e) => setRegimeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium text-[#0F172A]"
            >
              <option value="all">Tous régimes</option>
              {uniqueRegimes.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'docs' | 'missing' | 'volume')}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-medium text-[#172554]"
            >
              <option value="name">Tri : Nom A–Z</option>
              <option value="docs">Tri : Nb documents</option>
              <option value="missing">Tri : Pièces manquantes</option>
              <option value="volume">Tri : Volume mensuel</option>
            </select>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {directoryRows.map(
            ({ company, filesCount, missingCount, pendingTasks, onbDone, onbTotal, lastActivity }) => (
              <Card
                key={company.id}
                className="flex flex-col justify-between hover:border-[#3B82F6]/60 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">{company.name}</h3>
                      <p className="font-mono text-[11px] font-semibold text-[#172554] mt-0.5">
                        MF : {company.matriculeFiscal}
                      </p>
                    </div>
                    <Badge
                      variant={
                        company.status === 'active'
                          ? 'success'
                          : company.status === 'pending_onboarding'
                          ? 'warning'
                          : 'danger'
                      }
                    >
                      {company.status === 'active'
                        ? 'Actif'
                        : company.status === 'pending_onboarding'
                        ? 'Onboarding'
                        : 'Suspendu'}
                    </Badge>
                  </div>

                  <p className="mt-2 text-[11px] text-[#64748B] flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {company.city} · {company.taxRegime}
                  </p>
                  <p className="mt-1 text-[11px] text-[#475569]">
                    Comptable : <strong className="text-[#172554]">{getAccountantName(company.assignedAccountantId)}</strong>
                  </p>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] p-2.5 text-center border border-slate-100">
                    <div>
                      <p className="text-sm font-bold text-[#172554] tabular-nums">{filesCount}</p>
                      <p className="text-[10px] text-[#64748B]">Documents</p>
                    </div>
                    <div>
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          missingCount > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
                        }`}
                      >
                        {missingCount}
                      </p>
                      <p className="text-[10px] text-[#64748B]">Manquants</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#7C3AED] tabular-nums">{pendingTasks}</p>
                      <p className="text-[10px] text-[#64748B]">Tâches</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                  <div className="text-[#64748B]">
                    <span>Dossier légal : {onbDone}/{onbTotal}</span>
                    <span className="mx-1.5">•</span>
                    <span>MAJ {lastActivity}</span>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedClientId(company.id);
                      setWorkspaceTab('dms');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#172554] px-3 py-1.5 font-semibold text-white hover:bg-[#1E3A8A]"
                  >
                    <span>Ouvrir</span>
                    <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </button>
                </div>
              </Card>
            )
          )}
        </div>

        <ClientOnboardingWizardModal
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          mode={myAccountantId ? 'accountant' : 'admin'}
          fixedAccountantId={myAccountantId || undefined}
        />
      </div>
    );
  }

  // ==================== CLIENT WORKSPACE VIEW ====================
  const clientOnboarding = onboardingDocs.filter((d) => d.clientId === selectedClient.id);
  const clientSalesInvoices = salesInvoices.filter((inv) => inv.clientId === selectedClient.id);

  return (
    <div className="space-y-5 animate-fade-slide-up">
      {/* Breadcrumb & Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <button
            onClick={() => setSelectedClientId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>Retour à l'annuaire des dossiers clients</span>
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {selectedClient.name}
            </h1>
            <Badge variant="primary">{selectedClient.legalStatus || 'SARL'}</Badge>
            <Badge
              variant={
                selectedClient.status === 'active'
                  ? 'success'
                  : selectedClient.status === 'pending_onboarding'
                  ? 'warning'
                  : 'danger'
              }
            >
              {selectedClient.status === 'active'
                ? 'Dossier actif'
                : selectedClient.status === 'pending_onboarding'
                ? 'Onboarding'
                : 'Suspendu'}
            </Badge>
          </div>
          <p className="text-xs text-[#64748B]">
            MF : <strong className="font-mono text-[#172554]">{selectedClient.matriculeFiscal}</strong> · RNE :{' '}
            {selectedClient.rneNumber} · {selectedClient.taxRegime} · Référent :{' '}
            <strong className="text-[#0F172A]">{getAccountantName(selectedClient.assignedAccountantId)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => {
              setMissingDocName('');
              setMissingDocReason('');
              setMissingDocDeadline('');
              setMissingModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 font-semibold text-amber-800 hover:bg-amber-100"
          >
            <Send className="h-4 w-4" />
            <span>Demander pièce</span>
          </button>
          <button
            onClick={() => setNewFolderOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <FolderPlus className="h-4 w-4 text-[#7C3AED]" />
            <span>Nouveau dossier</span>
          </button>
          <button
            onClick={() => openUploadModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A] shadow-sm"
          >
            <Upload className="h-4 w-4" />
            <span>Importer une pièce</span>
          </button>
        </div>
      </div>

      {/* Workspace Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'dms', label: 'Arborescence GED (7 dossiers)', icon: Folder },
            { id: 'workflow', label: 'Suivi Comptable Mensuel (7 étapes)', icon: Layers },
            {
              id: 'juridique',
              label: `Dossier Juridique (${clientOnboarding.filter((d) => d.status === 'valide').length}/${clientOnboarding.length || 6})`,
              icon: FileCheck2,
            },
            {
              id: 'ventes',
              label: `Factures de vente (${clientSalesInvoices.length})`,
              icon: Receipt,
            },
            {
              id: 'historique',
              label: `Historique des validations (${decidedValidations.length})`,
              icon: CheckCircle2,
            },
          ].map((tabItem) => {
            const Icon = tabItem.icon;
            const active = workspaceTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                onClick={() =>
                  setWorkspaceTab(tabItem.id as 'dms' | 'workflow' | 'juridique' | 'ventes' | 'historique')
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#172554] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-[#475569] hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Calendar className="h-4 w-4 text-[#3B82F6]" />
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#172554]"
          >
            <option value={2026}>Exercice 2026</option>
            <option value={2025}>Exercice 2025</option>
          </select>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#172554]"
          >
            {MONTHS_FR.map((m, idx) => {
              const n = clientFiles.filter((f) => f.clientId === selectedClientId && f.folderKey === '02_comptabilite_mensuelle'
                && f.year === selectedYear && f.month === idx + 1).length;
              return (
                <option key={m} value={idx + 1}>
                  {m}{n ? ` (${n})` : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* ==================== TAB 1: DMS ==================== */}
      {workspaceTab === 'dms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Folder Tree */}
          <Card className="lg:col-span-4 space-y-3" padding="sm">
            <div className="px-2 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Architecture du dossier client
              </p>
            </div>
            <div className="space-y-1">
              {ROOT_CLIENT_FOLDERS.map((folder) => {
                const isActive = activeFolderKey === folder.key && !selectedCustomFolderId;
                // The monthly folder counts the selected month (what opens on click); the others count everything.
                const count = clientFiles.filter(
                  (f) => f.clientId === selectedClient.id && f.folderKey === folder.key &&
                    (folder.key !== '02_comptabilite_mensuelle' || (f.year === selectedYear && f.month === selectedMonth))
                ).length;
                const customChildren = clientCustomFolders.filter(
                  (cf) => cf.parentFolderKey === folder.key
                );
                return (
                  <div key={folder.key} className="space-y-1">
                    <button
                      onClick={() => {
                        setActiveFolderKey(folder.key);
                        setSelectedCustomFolderId(null);
                        setSelectedSubLabel('all');
                        setSelectedMonthlyCat('all');
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-[#172554] text-white'
                          : 'text-[#0F172A] hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Folder className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-300' : 'text-[#3B82F6]'}`} />
                        <span className="truncate">{getFolderLabel(folder.key)}</span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${
                          isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#64748B]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>

                    {/* Sub-tree for active folder */}
                    {activeFolderKey === folder.key && (
                      <div className="ms-5 space-y-1 border-s border-slate-200 ps-2.5 py-1">
                        {folder.key === '02_comptabilite_mensuelle' ? (
                          <>
                            <button
                              onClick={() => {
                                setSelectedCustomFolderId(null);
                                setSelectedMonthlyCat('all');
                              }}
                              className={`block w-full rounded-lg px-2.5 py-1 text-start text-[11px] font-medium ${
                                !selectedCustomFolderId && selectedMonthlyCat === 'all'
                                  ? 'bg-blue-50 text-[#172554] font-semibold'
                                  : 'text-[#64748B] hover:text-[#0F172A]'
                              }`}
                            >
                              {MONTHS_FR[selectedMonth - 1]} {selectedYear} — Tout
                            </button>
                            {MONTHLY_BUCKETS.map((b) => (
                              <button
                                key={b.key}
                                onClick={() => {
                                  setSelectedCustomFolderId(null);
                                  setSelectedMonthlyCat(b.key);
                                }}
                                className={`block w-full rounded-lg px-2.5 py-1 text-start text-[11px] font-medium ${
                                  !selectedCustomFolderId && selectedMonthlyCat === b.key
                                    ? 'bg-blue-50 text-[#172554] font-semibold'
                                    : 'text-[#64748B] hover:text-[#0F172A]'
                                }`}
                              >
                                {b.label}
                              </button>
                            ))}
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setSelectedCustomFolderId(null);
                                setSelectedSubLabel('all');
                              }}
                              className={`block w-full rounded-lg px-2.5 py-1 text-start text-[11px] font-medium ${
                                !selectedCustomFolderId && selectedSubLabel === 'all'
                                  ? 'bg-blue-50 text-[#172554] font-semibold'
                                  : 'text-[#64748B] hover:text-[#0F172A]'
                              }`}
                            >
                              Tous les sous-dossiers
                            </button>
                            {folder.subfolders.map((sub) => (
                              <button
                                key={sub}
                                onClick={() => {
                                  setSelectedCustomFolderId(null);
                                  setSelectedSubLabel(sub);
                                }}
                                className={`block w-full rounded-lg px-2.5 py-1 text-start text-[11px] font-medium ${
                                  !selectedCustomFolderId && selectedSubLabel === sub
                                    ? 'bg-blue-50 text-[#172554] font-semibold'
                                    : 'text-[#64748B] hover:text-[#0F172A]'
                                }`}
                              >
                                {sub}
                              </button>
                            ))}
                          </>
                        )}

                        {customChildren.map((cf) => (
                          <button
                            key={cf.id}
                            onClick={() => setSelectedCustomFolderId(cf.id)}
                            className={`flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-start text-[11px] font-medium ${
                              selectedCustomFolderId === cf.id
                                ? 'bg-violet-50 text-[#7C3AED] font-semibold'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            <Folder className="h-3 w-3 text-[#7C3AED]" />
                            <span className="truncate">{cf.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Files Panel */}
          <Card className="lg:col-span-8 space-y-4" padding="sm">
            {/* Breadcrumb & search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 px-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
                <span className="font-semibold text-[#172554]">{selectedClient.name}</span>
                <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                <span className="font-semibold text-[#0F172A]">{getFolderLabel(activeFolderKey)}</span>
                {activeFolderKey === '02_comptabilite_mensuelle' && !selectedCustomFolderId && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    <span>{selectedYear}</span>
                    <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    <span className="font-semibold text-[#3B82F6]">{MONTHS_FR[selectedMonth - 1]}</span>
                  </>
                )}
                {(activeFolderKey === '03_retenues_source' ||
                  activeFolderKey === '04_declarations_fiscales') && (
                  <button
                    type="button"
                    onClick={() => setFilterPeriodFolders((p) => !p)}
                    className={`ms-2 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                      filterPeriodFolders
                        ? 'border-[#3B82F6] bg-blue-50 text-[#172554]'
                        : 'border-slate-200 bg-white text-[#64748B]'
                    }`}
                  >
                    {filterPeriodFolders
                      ? `${MONTHS_FR[selectedMonth - 1]} ${selectedYear}`
                      : 'Toutes périodes'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    placeholder="Filtrer fichiers..."
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 ps-8 pe-3 text-xs focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={fileStatusFilter}
                  onChange={(e) => setFileStatusFilter(e.target.value as 'all' | DocumentStatus)}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                >
                  <option value="all">Tous statuts</option>
                  <option value="validated">Validé</option>
                  <option value="processing">Reçu</option>
                  <option value="needs_review">À vérifier</option>
                  <option value="pending">En attente</option>
                  <option value="rejected">Rejeté</option>
                </select>
              </div>
            </div>

            {activeFiles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-10 text-center">
                <FileText className="mx-auto h-9 w-9 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                  Aucune pièce dans ce dossier / cette période
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Importez un justificatif ou basculez vers un autre mois/sous-dossier.
                </p>
                <button
                  onClick={() => openUploadModal()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Importer ici</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                      <th className="px-3 py-2.5 text-start">Document</th>
                      <th className="px-3 py-2.5 text-start">Catégorie</th>
                      <th className="px-3 py-2.5 text-end">Montant</th>
                      <th className="px-3 py-2.5 text-start">Dépôt</th>
                      <th className="px-3 py-2.5 text-start">Statut</th>
                      <th className="px-3 py-2.5 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeFiles.map((file) => (
                      <tr key={file.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-[#0F172A]">{file.fileName}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {file.fileType} · {file.fileSize} · {file.clientVisible ? 'Visible client' : 'Interne cabinet'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-[#475569]">{file.subCategoryLabel}</td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[#172554]">
                          {typeof file.amountTnd === 'number' ? formatTND(file.amountTnd, language) : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="text-[#0F172A]">{file.uploadDate}</p>
                          <p className="text-[11px] text-[#64748B]">{file.uploadedBy}</p>
                        </td>
                        <td className="px-3 py-2.5">{renderDocStatus(file.status)}</td>
                        <td className="px-3 py-2.5 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setPreviewFile(file)}
                              title="Aperçu & Historique"
                              className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => verifyClientFile(file.id, 'validated')}
                              title="Valider"
                              className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                setRenameTarget(file);
                                setRenameValue(file.fileName);
                              }}
                              title="Renommer"
                              className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => void downloadOriginal((file as { previewUrl?: string }).previewUrl, file.fileName)}
                              title="Télécharger"
                              className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(file)}
                              title="Supprimer"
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
            )}
          </Card>
        </div>
      )}

      {/* ==================== TAB 2: MONTHLY WORKFLOW ==================== */}
      {workspaceTab === 'workflow' && currentPeriod && (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Workflow Comptable Mensuel — {MONTHS_FR[selectedMonth - 1]} {selectedYear}
                </h2>
                <p className="text-xs text-[#64748B]">
                  Cliquez sur une étape pour mettre à jour l'avancement (synchronisé en temps réel avec le Portail Client).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={currentPeriod.declarationStatus}
                  onChange={(e) =>
                    updateAccountingPeriod({
                      clientId: selectedClient.id,
                      year: selectedYear,
                      month: selectedMonth,
                      workflowStage: currentPeriod.workflowStage,
                      declarationStatus: e.target.value as AccountingPeriod['declarationStatus'],
                      paymentStatus: currentPeriod.paymentStatus,
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-semibold text-[#172554]"
                >
                  <option value="non_demarree">Déclaration : Non démarrée</option>
                  <option value="en_preparation">Déclaration : En préparation</option>
                  <option value="prete">Déclaration : Prête</option>
                  <option value="deposee">Déclaration : Déposée</option>
                  <option value="payee">Déclaration : Payée</option>
                </select>
                <select
                  value={currentPeriod.paymentStatus}
                  onChange={(e) =>
                    updateAccountingPeriod({
                      clientId: selectedClient.id,
                      year: selectedYear,
                      month: selectedMonth,
                      workflowStage: currentPeriod.workflowStage,
                      declarationStatus: currentPeriod.declarationStatus,
                      paymentStatus: e.target.value as AccountingPeriod['paymentStatus'],
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-semibold text-[#172554]"
                >
                  <option value="non_du">Paiement : Non dû / À calculer</option>
                  <option value="en_attente">Paiement : En attente</option>
                  <option value="paye">Paiement : Enregistré</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
              {WORKFLOW_STAGES.map((item) => {
                const done = currentPeriod.workflowStage > item.stage;
                const active = currentPeriod.workflowStage === item.stage;
                return (
                  <button
                    key={item.stage}
                    onClick={() =>
                      updateAccountingPeriod({
                        clientId: selectedClient.id,
                        year: selectedYear,
                        month: selectedMonth,
                        workflowStage: item.stage,
                        declarationStatus:
                          item.stage >= 6
                            ? 'deposee'
                            : item.stage === 5
                            ? 'prete'
                            : item.stage >= 3
                            ? 'en_preparation'
                            : 'non_demarree',
                        paymentStatus: item.stage === 7 ? 'paye' : currentPeriod.paymentStatus,
                      })
                    }
                    className={`rounded-xl border p-3 text-start transition-all ${
                      active
                        ? 'border-[#3B82F6] bg-[#172554] text-white shadow-sm'
                        : done
                        ? 'border-emerald-200 bg-emerald-50/70 text-[#16A34A]'
                        : 'border-slate-200 bg-[#F8FAFC] text-[#64748B] hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase opacity-80">Étape {item.stage}</p>
                    <p className="mt-1 text-xs font-semibold leading-snug">{item.label}</p>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Checklist des pièces du mois ({MONTHS_FR[selectedMonth - 1]} {selectedYear})
              </h3>
              <span className="text-xs font-semibold text-[#3B82F6]">
                {monthlyFiles.length} pièce(s) reçue(s) sur la période
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MONTHLY_BUCKETS.map((bucket) => {
                const docs = monthlyFiles.filter((f) => f.monthlyCategory === bucket.key);
                const allValid = docs.length > 0 && docs.every((d) => d.status === 'validated');
                return (
                  <div
                    key={bucket.key}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#0F172A]">{bucket.label}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {docs.length} document(s) déposé(s)
                        </p>
                      </div>
                      <Badge variant={allValid ? 'success' : docs.length > 0 ? 'primary' : 'warning'}>
                        {allValid ? 'Vérifié' : docs.length > 0 ? 'À contrôler' : 'Manquant'}
                      </Badge>
                    </div>

                    {docs.length > 0 && (
                      <div className="space-y-1.5">
                        {docs.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 border border-slate-100"
                          >
                            <span className="truncate font-medium text-[#0F172A]">{d.fileName}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              {renderDocStatus(d.status)}
                              {d.status !== 'validated' && (
                                <button
                                  onClick={() => verifyClientFile(d.id, 'validated')}
                                  className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#16A34A] hover:bg-emerald-100"
                                >
                                  Valider
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => openUploadModal(bucket.key)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#172554] hover:bg-slate-50"
                      >
                        <Upload className="h-3 w-3" /> Déposer
                      </button>
                      <button
                        onClick={() => {
                          setMissingDocName(`${bucket.label} — ${MONTHS_FR[selectedMonth - 1]} ${selectedYear}`);
                          setMissingDocReason(
                            `Merci de déposer les pièces manquantes (${bucket.label}) pour la clôture de ${MONTHS_FR[selectedMonth - 1]} ${selectedYear}.`
                          );
                          setMissingDocDeadline('');
                          setMissingModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <Send className="h-3 w-3" /> Relancer client
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* ==================== TAB 3: JURIDIQUE ==================== */}
      {workspaceTab === 'juridique' && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Dossier Juridique & Pièces d'Onboarding ({selectedClient.name})
              </h2>
              <p className="text-xs text-[#64748B]">
                Validation des 6 pièces constitutives légales de l'entreprise tunisienne.
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {clientOnboarding.map((doc) => (
              <div key={doc.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F172A]">{doc.label}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {doc.fileName ? `Fichier : ${doc.fileName} (${doc.uploadedAt || '—'})` : 'En attente de dépôt client'}
                  </p>
                </div>
                <select
                  value={doc.status}
                  onChange={(e) =>
                    updateOnboardingDocStatus(
                      doc.id,
                      e.target.value as OnboardingDocumentStatus,
                      doc.fileName || `${doc.docType}_${selectedClient.name.slice(0, 6)}.pdf`
                    )
                  }
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-semibold text-[#172554]"
                >
                  <option value="a_fournir">À fournir</option>
                  <option value="recu">Reçu</option>
                  <option value="a_verifier">À vérifier</option>
                  <option value="valide">Validé</option>
                </select>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ==================== TAB 5: DECIDED VALIDATIONS (history) ==================== */}
      {workspaceTab === 'historique' && (
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-[#0F172A]">Historique des validations</h3>
          {decidedValidations.length === 0 ? (
            <p className="text-xs text-[#64748B]">Aucune décision enregistrée pour ce client.</p>
          ) : (
            <ul className="space-y-2">
              {decidedValidations.map((v) => (
                <li key={v.id} className="rounded-xl border border-slate-200/80 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">{v.pendingAction}</span>
                    <span className={v.status === 'approved' ? 'text-[#15803D] font-semibold' : v.status === 'rejected' ? 'text-[#B91C1C] font-semibold' : 'text-[#A16207] font-semibold'}>
                      {v.status === 'approved' ? 'Approuvée' : v.status === 'rejected' ? 'Rejetée' : 'Modifications demandées'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">{v.date} · {v.relatedDocument}</p>
                  {v.reviewerNote && <p className="mt-1 text-[11px] text-[#0F172A]">Note : {v.reviewerNote}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* ==================== TAB 4: CLIENT SALES INVOICES ==================== */}
      {workspaceTab === 'ventes' && (
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Factures de vente générées ({selectedClient.name})
              </h2>
              <p className="text-xs text-[#64748B]">
                Synchronisées automatiquement depuis le module Facturation Client vers le dossier « 02 — Factures de vente » (séparées des achats fournisseurs).
              </p>
            </div>
          </div>

          {clientSalesInvoices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center text-xs text-[#64748B]">
              Aucune facture de vente émise pour cette entreprise pour le moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                    <th className="px-3 py-2.5 text-start">N° Facture</th>
                    <th className="px-3 py-2.5 text-start">Client commercial</th>
                    <th className="px-3 py-2.5 text-start">Date</th>
                    <th className="px-3 py-2.5 text-end">Total HT</th>
                    <th className="px-3 py-2.5 text-end">TVA</th>
                    <th className="px-3 py-2.5 text-end">Total TTC</th>
                    <th className="px-3 py-2.5 text-start">Statut paiement</th>
                    <th className="px-3 py-2.5 text-start">Revue comptable</th>
                    <th className="px-3 py-2.5 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientSalesInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-mono font-semibold text-[#172554]">{inv.number}</td>
                      <td className="px-3 py-2.5">{inv.customerName}</td>
                      <td className="px-3 py-2.5 tabular-nums">{inv.issueDate}</td>
                      <td className="px-3 py-2.5 text-end tabular-nums">{formatTND(inv.totalHt, language)}</td>
                      <td className="px-3 py-2.5 text-end tabular-nums">{formatTND(inv.totalTva, language)}</td>
                      <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[#0F172A]">
                        {formatTND(inv.totalTtc, language)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={
                            inv.status === 'paid'
                              ? 'success'
                              : inv.status === 'partially_paid'
                              ? 'primary'
                              : inv.status === 'overdue'
                              ? 'danger'
                              : 'warning'
                          }
                        >
                          {inv.status === 'paid'
                            ? 'Payée'
                            : inv.status === 'partially_paid'
                            ? 'Partiel'
                            : inv.status === 'overdue'
                            ? 'En retard'
                            : inv.status === 'draft'
                            ? 'Brouillon'
                            : 'Émise'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={inv.accountantReviewed ? 'success' : 'violet'}>
                          {inv.accountantReviewed ? 'Vérifiée' : 'À vérifier'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setPreviewInvoice(inv)}
                            title="Aperçu A4"
                            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {!inv.accountantReviewed && (
                            <button
                              onClick={() => markInvoiceReviewedByAccountant(inv.id)}
                              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#16A34A] hover:bg-emerald-100"
                            >
                              Valider
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <InvoiceA4PreviewModal
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        company={selectedClient}
        settings={getClientInvoicingSettings(selectedClient.id)}
        doc={
          previewInvoice
            ? ({
                docTypeLabel: 'Facture de vente',
                number: previewInvoice.number,
                statusLabel: previewInvoice.status,
                issueDate: previewInvoice.issueDate,
                secondaryDateLabel: 'Échéance',
                secondaryDate: previewInvoice.dueDate,
                reference: previewInvoice.reference,
                paymentTerms: previewInvoice.paymentTerms,
                customerName: previewInvoice.customerName,
                customerAddress: previewInvoice.customerAddress,
                customerMatriculeFiscal: previewInvoice.customerMatriculeFiscal,
                customerPhone: previewInvoice.customerPhone,
                customerEmail: previewInvoice.customerEmail,
                items: previewInvoice.items,
                timbreFiscal: previewInvoice.timbreFiscal,
                amountPaid: previewInvoice.amountPaid,
                remainingBalance: previewInvoice.remainingBalance,
                notes: previewInvoice.notes,
              } satisfies PrintableDocumentData)
            : null
        }
      />

      {/* ==================== MODALS ==================== */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Importer un document dans le dossier client"
        subtitle={selectedClient.name}
      >
        <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Dossier cible</label>
              <select
                value={uploadFolderKey}
                onChange={(e) => setUploadFolderKey(e.target.value as RootFolderKey)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {ROOT_CLIENT_FOLDERS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.labelFr}
                  </option>
                ))}
              </select>
            </div>
            {uploadFolderKey === '02_comptabilite_mensuelle' ? (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Sous-catégorie mensuelle</label>
                <select
                  value={uploadMonthlyCat}
                  onChange={(e) => {
                    const cat = e.target.value as MonthlySubCategory;
                    setUploadMonthlyCat(cat);
                    setUploadSubLabel(MONTHLY_BUCKETS.find((b) => b.key === cat)?.label || cat);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
                >
                  {MONTHLY_BUCKETS.map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Libellé sous-dossier</label>
                <input
                  type="text"
                  value={uploadSubLabel}
                  onChange={(e) => setUploadSubLabel(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Année</label>
              <select
                value={uploadYear}
                onChange={(e) => setUploadYear(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                <option value={2026}>2026</option>
                <option value={2025}>2025</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Mois</label>
              <select
                value={uploadMonth}
                onChange={(e) => setUploadMonth(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {MONTHS_FR.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Fichier (sélection ou nom)</label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={uploadFileName}
                onChange={(e) => setUploadFileName(e.target.value)}
                placeholder="Ex: Facture_Fournisseur_Nov2026.pdf"
                className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
              <label className="cursor-pointer rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-semibold text-[#172554] hover:bg-slate-200">
                Parcourir
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setUploadFileName(f.name);
                      setUploadRealFile(f);
                      const ext = f.name.split('.').pop()?.toUpperCase();
                      if (ext === 'CSV' || ext === 'PNG' || ext === 'JPG') setUploadFileType(ext);
                      else setUploadFileType('PDF');
                      setUploadFileSize(`${Math.max(12, Math.round(f.size / 1024))} Ko`);
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Montant TND (optionnel)</label>
              <input
                type="number"
                step="0.001"
                value={uploadAmount}
                onChange={(e) => setUploadAmount(e.target.value)}
                placeholder="Ex: 1450.000"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 font-medium text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={uploadClientVisible}
                  onChange={(e) => setUploadClientVisible(e.target.checked)}
                />
                Visible dans le Portail Client
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              Enregistrer la pièce
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        title="Créer un sous-dossier personnalisé"
        subtitle={selectedClient.name}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newFolderName.trim()) return;
            createClientFolder({
              clientId: selectedClient.id,
              parentFolderKey: newFolderParent,
              name: newFolderName.trim(),
            });
            setNewFolderName('');
            setNewFolderOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Dossier parent</label>
            <select
              value={newFolderParent}
              onChange={(e) => setNewFolderParent(e.target.value as RootFolderKey)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            >
              {ROOT_CLIENT_FOLDERS.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.labelFr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Nom du sous-dossier</label>
            <input
              type="text"
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Ex: Contrôle fiscal 2026"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewFolderOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              Créer le dossier
            </button>
          </div>
        </form>
      </Modal>

      <DocumentViewer
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.fileName || ''}
        subtitle={previewFile ? `${previewFile.subCategoryLabel} · ${previewFile.fileSize}` : ''}
        url={(previewFile as (ClientFile & { previewUrl?: string }) | null)?.previewUrl}
        fileName={previewFile?.fileName || ''}
      >
        {previewFile && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAFC] p-3 border border-slate-200">
              <div>
                <p className="text-[#64748B]">Déposé par</p>
                <p className="font-semibold text-[#0F172A]">{previewFile.uploadedBy}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Date & Statut</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span>{previewFile.uploadDate}</span>
                  {renderDocStatus(previewFile.status)}
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3.5">
              <p className="font-semibold text-[#0F172A] flex items-center gap-1.5 mb-2">
                <History className="h-4 w-4 text-[#3B82F6]" />
                Historique d'audit du document
              </p>
              <div className="space-y-2">
                {previewFile.history.map((h, i) => (
                  <div key={i} className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#0F172A]">
                      {h.actor} — {h.action}
                    </span>
                    <span className="text-[#64748B] tabular-nums">{h.date}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  verifyClientFile(previewFile.id, 'validated');
                  setPreviewFile(null);
                }}
                className="rounded-xl bg-[#16A34A] px-3.5 py-2 font-semibold text-white"
              >
                Valider la pièce
              </button>
              <button
                onClick={() => {
                  verifyClientFile(previewFile.id, 'rejected');
                  setPreviewFile(null);
                }}
                className="rounded-xl bg-rose-50 px-3.5 py-2 font-semibold text-[#DC2626]"
              >
                Rejeter
              </button>
            </div>
          </div>
        )}
      </DocumentViewer>

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Renommer le fichier"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (renameTarget && renameValue.trim()) {
              renameClientFile(renameTarget.id, renameValue.trim());
              setRenameTarget(null);
            }
          }}
          className="space-y-3 text-xs"
        >
          <input
            type="text"
            required
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRenameTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white"
            >
              Renommer
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirmer la suppression"
        subtitle={deleteTarget?.fileName}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#475569]">
            Voulez-vous vraiment supprimer <strong>{deleteTarget?.fileName}</strong> du dossier GED client ? Cette action est journalisée.
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              onClick={() => {
                if (deleteTarget) deleteClientFile(deleteTarget.id);
                setDeleteTarget(null);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-[#DC2626] px-4 py-2 font-semibold text-white"
            >
              <Clock className="h-3.5 w-3.5" /> Confirmer la suppression
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={missingModalOpen}
        onClose={() => setMissingModalOpen(false)}
        title="Demander une pièce manquante au client"
        subtitle={`${selectedClient.name} — synchronisé avec le Portail Client`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!missingDocName.trim() || !missingDocReason.trim()) return;
            requestMissingDocumentFromClient({
              clientId: selectedClient.id,
              documentName: missingDocName.trim(),
              reason: missingDocReason.trim(),
              deadline: missingDocDeadline || undefined,
            });
            setMissingModalOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Nom du document demandé *</label>
            <input
              type="text"
              required
              value={missingDocName}
              onChange={(e) => setMissingDocName(e.target.value)}
              placeholder="Ex : Relevé bancaire Février 2026"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Motif / Précisions *</label>
            <textarea
              rows={2}
              required
              value={missingDocReason}
              onChange={(e) => setMissingDocReason(e.target.value)}
              placeholder="Indiquez la raison de la demande pour le client..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Date limite souhaitée (optionnel)</label>
            <input
              type="date"
              value={missingDocDeadline}
              onChange={(e) => setMissingDocDeadline(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMissingModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              <Send className="h-3.5 w-3.5" />
              Envoyer la demande
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
