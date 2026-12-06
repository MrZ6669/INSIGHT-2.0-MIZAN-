// Static labels and defaults for the interface. No business data: everything else comes from /api/workspace.

import type {
  AccountantProfile,
  AccountingPeriod,
  AccountingTask,
  ActivityLogEntry,
  AgentId,
  AgentMeta,
  AnalyzedFileItem,
  AnomalyItem,
  BankTransaction,
  ClientCompany,
  ClientFile,
  ClientFolder,
  ClientInvoicingSettings,
  ClientMessage,
  ClientRequest,
  CommercialCustomer,
  CommercialSupplier,
  CatalogProduct,
  CreditNote,
  DeliveryNote,
  GlobalMonitoringEvent,
  InvoicePayment,
  ManagedDocument,
  MissingDocumentRequest,
  NotificationItem,
  OnboardingDocType,
  OnboardingDocument,
  PermissionKey,
  PlatformUser,
  RolePermissionsMap,
  RootFolderKey,
  SalesInvoice,
  SalesQuote,
  SystemSettingsConfig,
  TaxObligation,
  ValidationItem,
} from '../types';

export const AI_AGENTS: Record<AgentId, AgentMeta> = {
  document: {
    id: 'document',
    name: 'Document Agent',
    roleFr: 'Extraction & validation fiscale OCR',
    roleEn: 'Financial OCR extraction & validation',
    roleAr: 'استخراج وتحقق ضريبي من الوثائق',
    color: 'text-[#3B82F6]',
    bgColor: 'bg-[#3B82F6]/10',
    borderColor: 'border-[#3B82F6]/25',
  },
  reconciliation: {
    id: 'reconciliation',
    name: 'Reconciliation Agent',
    roleFr: 'Appariement bancaire & factures',
    roleEn: 'Bank & invoice matching',
    roleAr: 'مطابقة الكشوفات والفواتير',
    color: 'text-[#16A34A]',
    bgColor: 'bg-[#16A34A]/10',
    borderColor: 'border-[#16A34A]/25',
  },
  detective: {
    id: 'detective',
    name: 'Detective Agent',
    roleFr: 'Détection d’anomalies & doublons',
    roleEn: 'Anomaly & duplicate detection',
    roleAr: 'كشف الشذوذ والتناقضات',
    color: 'text-[#7C3AED]',
    bgColor: 'bg-[#7C3AED]/10',
    borderColor: 'border-[#7C3AED]/25',
  },
  assistant: {
    id: 'assistant',
    name: 'Assistant Agent',
    roleFr: 'Interprétation & rédaction client',
    roleEn: 'Request triage & response drafting',
    roleAr: 'تفسير الطلبات وصياغة الردود',
    color: 'text-[#172554]',
    bgColor: 'bg-[#172554]/10',
    borderColor: 'border-[#172554]/20',
  },
};

export const PERMISSION_LIST: {
  key: PermissionKey;
  labelFr: string;
  labelEn: string;
  labelAr: string;
  category: 'governance' | 'documents' | 'workflows' | 'system';
}[] = [
  {
    key: 'manage_users',
    labelFr: 'Gérer les utilisateurs',
    labelEn: 'Manage users',
    labelAr: 'إدارة المستخدمين',
    category: 'governance',
  },
  {
    key: 'manage_accountants',
    labelFr: 'Gérer les comptables',
    labelEn: 'Manage accountants',
    labelAr: 'إدارة المحاسبين',
    category: 'governance',
  },
  {
    key: 'manage_clients',
    labelFr: 'Gérer les entreprises clientes',
    labelEn: 'Manage client companies',
    labelAr: 'إدارة الشركات الحريفة',
    category: 'governance',
  },
  {
    key: 'upload_documents',
    labelFr: 'Importer des documents',
    labelEn: 'Upload documents',
    labelAr: 'رفع الوثائق',
    category: 'documents',
  },
  {
    key: 'view_documents',
    labelFr: 'Consulter les documents',
    labelEn: 'View documents',
    labelAr: 'عرض الوثائق',
    category: 'documents',
  },
  {
    key: 'delete_documents',
    labelFr: 'Supprimer des documents',
    labelEn: 'Delete documents',
    labelAr: 'حذف الوثائق',
    category: 'documents',
  },
  {
    key: 'create_requests',
    labelFr: 'Créer des demandes comptables',
    labelEn: 'Create accounting requests',
    labelAr: 'إنشاء طلبات محاسبية',
    category: 'workflows',
  },
  {
    key: 'process_requests',
    labelFr: 'Traiter les demandes clients',
    labelEn: 'Process client requests',
    labelAr: 'معالجة طلبات الحرفاء',
    category: 'workflows',
  },
  {
    key: 'approve_validations',
    labelFr: 'Approuver les validations IA',
    labelEn: 'Approve AI validations',
    labelAr: 'المصادقة على قرارات الذكاء الاصطناعي',
    category: 'workflows',
  },
  {
    key: 'export_reports',
    labelFr: 'Exporter les rapports financiers',
    labelEn: 'Export financial reports',
    labelAr: 'تصدير التقارير المالية',
    category: 'workflows',
  },
  {
    key: 'access_monitoring',
    labelFr: 'Accéder au monitoring global',
    labelEn: 'Access platform monitoring',
    labelAr: 'الوصول إلى المراقبة الشاملة',
    category: 'system',
  },
  {
    key: 'manage_system_settings',
    labelFr: 'Gérer les paramètres système',
    labelEn: 'Manage system settings',
    labelAr: 'إدارة إعدادات النظام',
    category: 'system',
  },
];

export const INITIAL_ROLE_PERMISSIONS: RolePermissionsMap = {
  admin: {
    manage_users: true,
    manage_accountants: true,
    manage_clients: true,
    upload_documents: false,
    view_documents: true,
    delete_documents: true,
    create_requests: false,
    process_requests: false,
    approve_validations: false,
    export_reports: true,
    access_monitoring: true,
    manage_system_settings: true,
  },
  accountant: {
    manage_users: false,
    manage_accountants: false,
    manage_clients: false,
    upload_documents: true,
    view_documents: true,
    delete_documents: true,
    create_requests: false,
    process_requests: true,
    approve_validations: true,
    export_reports: true,
    access_monitoring: false,
    manage_system_settings: false,
  },
  client: {
    manage_users: false,
    manage_accountants: false,
    manage_clients: false,
    upload_documents: true,
    view_documents: true,
    delete_documents: false,
    create_requests: true,
    process_requests: false,
    approve_validations: false,
    export_reports: false,
    access_monitoring: false,
    manage_system_settings: false,
  },
};

export const MONTHS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export const ROOT_CLIENT_FOLDERS: {
  key: RootFolderKey;
  code: string;
  labelFr: string;
  labelEn: string;
  labelAr: string;
  subfolders: string[];
}[] = [
  {
    key: '01_juridique',
    code: '01',
    labelFr: '01 — DOSSIER JURIDIQUE',
    labelEn: '01 — LEGAL DOSSIER',
    labelAr: '01 — الملف القانوني',
    subfolders: [
      'Patente',
      'Statuts',
      'CIN du dirigeant',
      'Contrat de location',
      'RNE',
      'Affiliation CNSS',
    ],
  },
  {
    key: '02_comptabilite_mensuelle',
    code: '02',
    labelFr: '02 — COMPTABILITÉ MENSUELLE',
    labelEn: '02 — MONTHLY ACCOUNTING',
    labelAr: '02 — المحاسبة الشهرية',
    subfolders: [
      "Factures d'achat",
      'Factures de vente',
      'Relevés bancaires',
      'Pièces justificatives',
    ],
  },
  {
    key: '03_retenues_source',
    code: '03',
    labelFr: '03 — RETENUES À LA SOURCE',
    labelEn: '03 — WITHHOLDING TAX',
    labelAr: '03 — الخصم من المورد',
    subfolders: [
      'Retenues sur achats',
      'Retenues sur ventes',
      'Attestations et justificatifs',
    ],
  },
  {
    key: '04_declarations_fiscales',
    code: '04',
    labelFr: '04 — DÉCLARATIONS FISCALES',
    labelEn: '04 — TAX DECLARATIONS',
    labelAr: '04 — التصاريح الجبائية',
    subfolders: [
      'Déclarations mensuelles',
      'Acomptes provisionnels',
      'Impôt sur les sociétés (IS)',
    ],
  },
  {
    key: '05_etats_financiers',
    code: '05',
    labelFr: '05 — ÉTATS FINANCIERS',
    labelEn: '05 — FINANCIAL STATEMENTS',
    labelAr: '05 — القوائم المالية',
    subfolders: ['Bilan', 'État de résultat', 'Annexes', 'Documents de clôture'],
  },
  {
    key: '06_dossier_social',
    code: '06',
    labelFr: '06 — DOSSIER SOCIAL',
    labelEn: '06 — SOCIAL & PAYROLL',
    labelAr: '06 — الملف الاجتماعي',
    subfolders: [
      'Affiliation CNSS',
      'Déclarations CNSS',
      'Déclarations des employés',
      'Documents du personnel',
    ],
  },
  {
    key: '07_correspondances',
    code: '07',
    labelFr: '07 — CORRESPONDANCES',
    labelEn: '07 — CORRESPONDENCE',
    labelAr: '07 — المراسلات',
    subfolders: [
      'Demandes clients',
      'Documents complémentaires',
      'Messages',
      'Historique des échanges',
    ],
  },
];

export const ONBOARDING_DOC_TEMPLATES: {
  docType: OnboardingDocType;
  label: string;
}[] = [
  { docType: 'patente', label: 'Patente (Déclaration d’existence)' },
  { docType: 'statuts', label: 'Statuts de la société enregistrés' },
  { docType: 'cin_dirigeant', label: 'CIN du dirigeant / gérant' },
  { docType: 'contrat_location', label: 'Contrat de location ou titre de propriété' },
  { docType: 'extrait_rne', label: 'Extrait du Registre National des Entreprises (RNE)' },
  { docType: 'attestation_cnss', label: 'Attestation d’affiliation CNSS' },
];

export const TAX_OBLIGATIONS_CATALOG: TaxObligation[] = [
  {
    type: 'declaration_mensuelle',
    labelFr: 'Déclaration mensuelle',
    labelEn: 'Monthly tax declaration',
    labelAr: 'التصريح الشهري بالأداءات',
    frequency: 'Mensuelle (12× / an)',
    configurableNote: 'Échéance paramétrable par dossier (PM / PP)',
  },
  {
    type: 'acompte_provisionnel',
    labelFr: 'Acompte provisionnel',
    labelEn: 'Provisional tax installment',
    labelAr: 'القسط الاحتياطي',
    frequency: '3× / an',
    configurableNote: 'Périodes paramétrables (3 échéances annuelles)',
  },
  {
    type: 'rs_achats',
    labelFr: 'Retenue à la source sur achats',
    labelEn: 'Withholding tax on purchases',
    labelAr: 'الخصم من المورد على المشتريات',
    frequency: 'Mensuelle',
    configurableNote: 'Contrôle des certificats RS fournisseurs',
  },
  {
    type: 'rs_ventes',
    labelFr: 'Retenue à la source sur ventes',
    labelEn: 'Withholding tax on sales',
    labelAr: 'الخصم من المورد على المبيعات',
    frequency: 'Mensuelle',
    configurableNote: 'Collecte des attestations reçues des clients',
  },
  {
    type: 'etats_financiers',
    labelFr: 'États financiers',
    labelEn: 'Annual financial statements',
    labelAr: 'القوائم المالية السنوية',
    frequency: 'Annuelle',
    configurableNote: 'Bilan, État de résultat & Annexes',
  },
  {
    type: 'impot_societes',
    labelFr: 'Impôt sur les sociétés (IS)',
    labelEn: 'Corporate income tax (IS)',
    labelAr: 'الضريبة على الشركات',
    frequency: 'Annuelle',
    configurableNote: 'Liasse fiscale annuelle paramétrable',
  },
  {
    type: 'declaration_cnss',
    labelFr: 'Déclaration CNSS',
    labelEn: 'CNSS social security filing',
    labelAr: 'التصريح لدى الصندوق الوطني للضمان الاجتماعي',
    frequency: 'Trimestrielle',
    configurableNote: 'Déclaration trimestrielle de salaires',
  },
  {
    type: 'declaration_employes',
    labelFr: 'Déclaration des employés',
    labelEn: 'Annual employee declaration',
    labelAr: 'التصريح السنوي للأجراء',
    frequency: 'Annuelle',
    configurableNote: 'État récapitulatif annuel employeur',
  },
];

export const DEFAULT_INVOICING_SETTINGS_TEMPLATE: Omit<ClientInvoicingSettings, 'clientId'> = {
  logoText: '',
  headerSubtitle: 'Facturation & Gestion Commerciale',
  invoicePrefix: 'FAC',
  quotePrefix: 'DEV',
  deliveryPrefix: 'BL',
  creditPrefix: 'AV',
  nextInvoiceSeq: 101,
  nextQuoteSeq: 51,
  nextDeliverySeq: 31,
  nextCreditSeq: 11,
  defaultTimbreFiscal: 1.0, // TODO(confirm) stamp duty amount; editable per client
  availableVatRates: [0, 7, 13, 19], // TODO(confirm) VAT rates; editable per client
  defaultVatRate: 19,
  defaultPaymentTerms: 'Paiement à 30 jours net',
  ribBankInfo: '',
  footerNote: 'Merci pour votre confiance. Tout retard de paiement peut entraîner des pénalités conformément aux conditions générales.',
};

export const INITIAL_SYSTEM_SETTINGS: SystemSettingsConfig = {
  platformName: 'MIZAN',
  supportEmail: '',
  defaultCurrency: 'TND',
  defaultLanguage: 'fr',
  ocrConfidenceThreshold: 88,
  aiAutoPreClassify: true,
  requireHumanValidation: true,
  emailNotifications: true,
  criticalAnomalyAlerts: true,
  auditRetentionYears: 10,
  documentRetentionYears: 10,
  mfaRequired: true,
  sessionTimeoutMinutes: 60,
  allowClientSelfUpload: true,
};

// Empty starting state: the store fills these from the server after sign-in.
export const INITIAL_ANALYZED_FILES: AnalyzedFileItem[] = [];
export const INITIAL_TRANSACTIONS: BankTransaction[] = [];
export const INITIAL_ANOMALIES: AnomalyItem[] = [];
export const INITIAL_DOCUMENTS: ManagedDocument[] = [];
export const INITIAL_CLIENT_REQUESTS: ClientRequest[] = [];
export const INITIAL_VALIDATIONS: ValidationItem[] = [];
export const INITIAL_ACTIVITY_LOGS: ActivityLogEntry[] = [];
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];
export const INITIAL_CLIENT_COMPANIES: ClientCompany[] = [];
export const INITIAL_ACCOUNTANTS: AccountantProfile[] = [];
export const INITIAL_PLATFORM_USERS: PlatformUser[] = [];
export const INITIAL_GLOBAL_EVENTS: GlobalMonitoringEvent[] = [];
export const INITIAL_MISSING_DOC_REQUESTS: MissingDocumentRequest[] = [];
export const INITIAL_CLIENT_MESSAGES: ClientMessage[] = [];
export const INITIAL_ONBOARDING_DOCUMENTS: OnboardingDocument[] = [];
export const INITIAL_CLIENT_FOLDERS: ClientFolder[] = [];
export const INITIAL_CLIENT_FILES: ClientFile[] = [];
export const INITIAL_ACCOUNTING_PERIODS: AccountingPeriod[] = [];
export const INITIAL_ACCOUNTING_TASKS: AccountingTask[] = [];
export const INITIAL_INVOICING_SETTINGS: ClientInvoicingSettings[] = [];
export const INITIAL_COMMERCIAL_CUSTOMERS: CommercialCustomer[] = [];
export const INITIAL_COMMERCIAL_SUPPLIERS: CommercialSupplier[] = [];
export const INITIAL_CATALOG_PRODUCTS: CatalogProduct[] = [];
export const INITIAL_SALES_INVOICES: SalesInvoice[] = [];
export const INITIAL_SALES_QUOTES: SalesQuote[] = [];
export const INITIAL_DELIVERY_NOTES: DeliveryNote[] = [];
export const INITIAL_CREDIT_NOTES: CreditNote[] = [];
export const INITIAL_INVOICE_PAYMENTS: InvoicePayment[] = [];
export const AI_COPILOT_SUGGESTIONS: Record<string, { agent: AgentId; title: string; summary: string; actions: { label: string; route?: string }[] }> = {};
