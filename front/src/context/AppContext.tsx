import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_INVOICING_SETTINGS_TEMPLATE,
  DEMO_ACCOUNTS,
  INITIAL_ACCOUNTANTS,
  INITIAL_ACCOUNTING_PERIODS,
  INITIAL_ACCOUNTING_TASKS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ANALYZED_FILES,
  INITIAL_ANOMALIES,
  INITIAL_CATALOG_PRODUCTS,
  INITIAL_CLIENT_COMPANIES,
  INITIAL_CLIENT_FILES,
  INITIAL_CLIENT_FOLDERS,
  INITIAL_CLIENT_MESSAGES,
  INITIAL_CLIENT_REQUESTS,
  INITIAL_COMMERCIAL_CUSTOMERS,
  INITIAL_COMMERCIAL_SUPPLIERS,
  INITIAL_CREDIT_NOTES,
  INITIAL_DELIVERY_NOTES,
  INITIAL_DOCUMENTS,
  INITIAL_GLOBAL_EVENTS,
  INITIAL_INVOICE_PAYMENTS,
  INITIAL_INVOICING_SETTINGS,
  INITIAL_MISSING_DOC_REQUESTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ONBOARDING_DOCUMENTS,
  INITIAL_PLATFORM_USERS,
  INITIAL_ROLE_PERMISSIONS,
  INITIAL_SALES_INVOICES,
  INITIAL_SALES_QUOTES,
  INITIAL_SYSTEM_SETTINGS,
  INITIAL_TRANSACTIONS,
  INITIAL_VALIDATIONS,
  MONTHS_FR,
  ONBOARDING_DOC_TEMPLATES,
} from '../data/mockData';
import { computeDocumentTotals, formatInvoiceSeq, roundTnd } from '../utils/invoicing';
import { TRANSLATIONS } from '../i18n/translations';
import type { TranslationDictionary } from '../i18n/translations';
import type {
  AccountantProfile,
  AccountingPeriod,
  AccountingTask,
  ActivityLogEntry,
  AgentId,
  AnalyzedFileItem,
  AnomalyItem,
  AnomalyStatus,
  AuthUser,
  BankTransaction,
  CatalogProduct,
  ClientCompany,
  ClientFile,
  ClientFolder,
  ClientInvoicingSettings,
  ClientMessage,
  ClientRequest,
  CommercialCustomer,
  CommercialSupplier,
  CreditNote,
  DeliveryNote,
  DocumentCategory,
  DocumentStatus,
  GlobalMonitoringEvent,
  InvoiceLineItem,
  InvoicePayment,
  InvoiceStatus,
  Language,
  ManagedDocument,
  MissingDocumentRequest,
  MonthlySubCategory,
  MonthlyWorkflowStage,
  NotificationItem,
  OnboardingDocType,
  OnboardingDocument,
  OnboardingDocumentStatus,
  PaymentMethod,
  PermissionKey,
  PlatformUser,
  PriorityLevel,
  RolePermissionsMap,
  RootFolderKey,
  SalesInvoice,
  SalesQuote,
  SystemSettingsConfig,
  ToastMessage,
  UserAccountStatus,
  UserRole,
  ValidationItem,
  ValidationStatus,
} from '../types';

const STORAGE_KEY = 'comptaflow_workspace_v4';

let idSequence = 100;
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${++idSequence}`;

interface PersistedWorkspace {
  currentUser?: AuthUser | null;
  language?: Language;
  platformUsers?: PlatformUser[];
  accountants?: AccountantProfile[];
  clientCompanies?: ClientCompany[];
  onboardingDocs?: OnboardingDocument[];
  clientFolders?: ClientFolder[];
  clientFiles?: ClientFile[];
  accountingPeriods?: AccountingPeriod[];
  accountingTasks?: AccountingTask[];
  clientRequests?: ClientRequest[];
  missingDocRequests?: MissingDocumentRequest[];
  clientMessages?: ClientMessage[];
  documents?: ManagedDocument[];
  rolePermissions?: RolePermissionsMap;
  systemSettings?: SystemSettingsConfig;
  globalEvents?: GlobalMonitoringEvent[];
  activityLogs?: ActivityLogEntry[];
  notifications?: NotificationItem[];
  autoThreshold?: number;
  requireValidationForAll?: boolean;
  // Phase 5 Invoicing
  commercialCustomers?: CommercialCustomer[];
  commercialSuppliers?: CommercialSupplier[];
  catalogProducts?: CatalogProduct[];
  salesInvoices?: SalesInvoice[];
  salesQuotes?: SalesQuote[];
  deliveryNotes?: DeliveryNote[];
  creditNotes?: CreditNote[];
  invoicePayments?: InvoicePayment[];
  invoicingSettings?: ClientInvoicingSettings[];
}

function readPersistedState(): PersistedWorkspace | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as PersistedWorkspace;
  } catch {
    return null;
  }
}

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDictionary;
  isRTL: boolean;
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  loginAsRole: (role: UserRole) => AuthUser | null;
  loginWithEmail: (email: string, fallbackRole?: UserRole, password?: string) => AuthUser | null;
  logout: () => void;
  updateMyProfile: (patch: { name: string; email: string; phone: string; jobTitle?: string; avatarColor?: string }) => void;
  changePassword: (currentPassword: string, newPassword: string) => boolean;
  resetUserPasswordSimulation: (email: string) => void;
  // Data
  analyzedFiles: AnalyzedFileItem[];
  setAnalyzedFiles: React.Dispatch<React.SetStateAction<AnalyzedFileItem[]>>;
  transactions: BankTransaction[];
  setTransactions: React.Dispatch<React.SetStateAction<BankTransaction[]>>;
  anomalies: AnomalyItem[];
  setAnomalies: React.Dispatch<React.SetStateAction<AnomalyItem[]>>;
  documents: ManagedDocument[];
  setDocuments: React.Dispatch<React.SetStateAction<ManagedDocument[]>>;
  clientRequests: ClientRequest[];
  setClientRequests: React.Dispatch<React.SetStateAction<ClientRequest[]>>;
  validations: ValidationItem[];
  activityLogs: ActivityLogEntry[];
  notifications: NotificationItem[];
  // Coherent KPI counters anchored to hackathon spec (248, 186, 12, 8) + dynamic deltas
  kpis: {
    documentsAnalyzed: number;
    transactionsReconciled: number;
    anomaliesDetected: number;
    pendingValidations: number;
  };
  // Coherent actions
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  logActivity: (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => void;
  handleValidationDecision: (id: string, decision: ValidationStatus, note?: string) => void;
  handleReconciliationAction: (
    txId: string,
    action: 'confirm' | 'reject' | 'review'
  ) => void;
  updateAnomalyStatus: (id: string, status: AnomalyStatus) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  // Settings
  autoThreshold: number;
  setAutoThreshold: (v: number) => void;
  requireValidationForAll: boolean;
  setRequireValidationForAll: (v: boolean) => void;
  // Phase 2 Admin & Shared Multi-Role State
  platformUsers: PlatformUser[];
  createPlatformUser: (user: Omit<PlatformUser, 'id' | 'createdAt' | 'lastLogin'>) => void;
  updatePlatformUser: (id: string, patch: Partial<PlatformUser>) => void;
  toggleUserStatus: (id: string, nextStatus: UserAccountStatus) => void;
  accountants: AccountantProfile[];
  createAccountant: (acc: Omit<AccountantProfile, 'id'>) => void;
  updateAccountant: (id: string, patch: Partial<AccountantProfile>) => void;
  assignClientsToAccountant: (accountantId: string, clientIds: string[]) => void;
  clientCompanies: ClientCompany[];
  createClientCompany: (company: Omit<ClientCompany, 'id' | 'createdAt'>) => void;
  updateClientCompany: (id: string, patch: Partial<ClientCompany>) => void;
  rolePermissions: RolePermissionsMap;
  toggleRolePermission: (role: UserRole, permission: PermissionKey) => void;
  resetRolePermissions: () => void;
  globalEvents: GlobalMonitoringEvent[];
  addGlobalEvent: (event: Omit<GlobalMonitoringEvent, 'id' | 'timestamp'>) => void;
  systemSettings: SystemSettingsConfig;
  updateSystemSettings: (next: SystemSettingsConfig) => void;
  // Phase 3 Client Portal & Bidirectional Workflows
  missingDocRequests: MissingDocumentRequest[];
  clientMessages: ClientMessage[];
  submitClientRequest: (payload: {
    requestType: NonNullable<ClientRequest['requestType']>;
    category: string;
    subject: string;
    description: string;
    period: string;
    priority: PriorityLevel;
    files: { fileName: string; fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV'; fileSize: string }[];
  }) => ClientRequest | null;
  requestMissingDocumentFromClient: (payload: {
    requestId?: string;
    clientId?: string;
    documentName: string;
    reason: string;
    deadline?: string;
  }) => void;
  uploadMissingDocument: (
    missingDocId: string,
    file: { fileName: string; fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV'; fileSize: string }
  ) => void;
  uploadClientDocument: (payload: {
    fileName: string;
    fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV';
    fileSize: string;
    category: DocumentCategory;
    summary?: string;
  }) => ManagedDocument | null;
  sendClientMessage: (payload: {
    clientId: string;
    content: string;
    senderRole: 'client' | 'accountant';
    requestId?: string;
    attachment?: { docId?: string; fileName: string; fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV'; fileSize: string };
  }) => void;
  markClientMessagesRead: (clientId: string, readerRole: 'client' | 'accountant') => void;
  updateClientCompanyProfile: (
    companyId: string,
    patch: Pick<ClientCompany, 'contactPerson' | 'email' | 'phone' | 'city'>
  ) => void;
  // Phase 4 Tunisian Accounting Workspace (Onboarding, Client Folders, Monthly Workflow, Tax Calendar)
  onboardingDocs: OnboardingDocument[];
  onboardNewClientCompany: (payload: {
    company: Omit<ClientCompany, 'id' | 'createdAt'>;
    docStatuses: Record<OnboardingDocType, { status: OnboardingDocumentStatus; fileName?: string }>;
    clientAccount: { name: string; email: string; phone: string; password: string };
  }) => ClientCompany;
  updateOnboardingDocStatus: (
    docId: string,
    status: OnboardingDocumentStatus,
    fileName?: string
  ) => void;
  clientFolders: ClientFolder[];
  createClientFolder: (payload: {
    clientId: string;
    parentFolderKey: RootFolderKey;
    name: string;
  }) => void;
  clientFiles: ClientFile[];
  uploadClientFile: (payload: {
    clientId: string;
    folderKey: RootFolderKey;
    customFolderId?: string;
    subCategoryLabel: string;
    monthlyCategory?: MonthlySubCategory;
    year?: number;
    month?: number;
    fileName: string;
    fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV';
    fileSize: string;
    amountTnd?: number;
    clientVisible?: boolean;
  }) => ClientFile;
  renameClientFile: (fileId: string, newName: string) => void;
  deleteClientFile: (fileId: string) => void;
  verifyClientFile: (fileId: string, nextStatus: DocumentStatus) => void;
  accountingPeriods: AccountingPeriod[];
  updateAccountingPeriod: (payload: {
    clientId: string;
    year: number;
    month: number;
    workflowStage: MonthlyWorkflowStage;
    declarationStatus: AccountingPeriod['declarationStatus'];
    paymentStatus: AccountingPeriod['paymentStatus'];
  }) => void;
  accountingTasks: AccountingTask[];
  createAccountingTask: (
    payload: Omit<AccountingTask, 'id' | 'createdAt'>
  ) => void;
  updateAccountingTask: (id: string, patch: Partial<AccountingTask>) => void;
  completeAccountingTask: (id: string) => void;
  deleteAccountingTask: (id: string) => void;
  // Phase 5 Invoicing
  commercialCustomers: CommercialCustomer[];
  commercialSuppliers: CommercialSupplier[];
  catalogProducts: CatalogProduct[];
  salesInvoices: SalesInvoice[];
  salesQuotes: SalesQuote[];
  deliveryNotes: DeliveryNote[];
  creditNotes: CreditNote[];
  invoicePayments: InvoicePayment[];
  invoicingSettings: ClientInvoicingSettings[];
  getClientInvoicingSettings: (clientId: string) => ClientInvoicingSettings;
  updateClientInvoicingSettings: (
    clientId: string,
    patch: Partial<ClientInvoicingSettings>
  ) => void;
  createCommercialCustomer: (
    payload: Omit<CommercialCustomer, 'id' | 'createdAt'>
  ) => CommercialCustomer;
  updateCommercialCustomer: (id: string, patch: Partial<CommercialCustomer>) => void;
  createCommercialSupplier: (
    payload: Omit<CommercialSupplier, 'id' | 'createdAt'>
  ) => CommercialSupplier;
  updateCommercialSupplier: (id: string, patch: Partial<CommercialSupplier>) => void;
  createCatalogProduct: (payload: Omit<CatalogProduct, 'id'>) => CatalogProduct;
  updateCatalogProduct: (id: string, patch: Partial<CatalogProduct>) => void;
  createSalesInvoice: (payload: {
    clientId: string;
    number?: string;
    status: InvoiceStatus;
    issueDate: string;
    dueDate: string;
    paymentTerms: string;
    reference?: string;
    customerId: string;
    customerName: string;
    customerAddress: string;
    customerMatriculeFiscal: string;
    customerPhone?: string;
    customerEmail?: string;
    items: InvoiceLineItem[];
    timbreFiscal: number;
    amountPaid?: number;
    linkedQuoteId?: string;
    linkedDeliveryNoteId?: string;
    notes?: string;
  }) => SalesInvoice;
  updateSalesInvoice: (id: string, patch: Partial<SalesInvoice>) => void;
  markInvoiceReviewedByAccountant: (invoiceId: string, note?: string) => void;
  recordInvoicePayment: (payload: {
    clientId: string;
    invoiceId: string;
    amountTnd: number;
    method: PaymentMethod;
    date: string;
    reference: string;
    notes?: string;
  }) => InvoicePayment | null;
  createSalesQuote: (payload: {
    clientId: string;
    issueDate: string;
    validUntil: string;
    customerId: string;
    customerName: string;
    customerAddress: string;
    customerMatriculeFiscal: string;
    items: InvoiceLineItem[];
    timbreFiscal: number;
    notes?: string;
  }) => SalesQuote;
  convertQuoteToDeliveryNote: (quoteId: string) => DeliveryNote | null;
  convertQuoteToInvoice: (quoteId: string) => SalesInvoice | null;
  createDeliveryNote: (payload: {
    clientId: string;
    issueDate: string;
    deliveryAddress: string;
    customerId: string;
    customerName: string;
    customerMatriculeFiscal: string;
    items: InvoiceLineItem[];
    notes?: string;
  }) => DeliveryNote;
  convertDeliveryNoteToInvoice: (deliveryNoteId: string) => SalesInvoice | null;
  createCreditNote: (payload: {
    clientId: string;
    linkedInvoiceId: string;
    issueDate: string;
    reason: string;
    items: InvoiceLineItem[];
    timbreFiscal: number;
  }) => CreditNote | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{
  children: React.ReactNode;
  initialUser?: AuthUser | null;
}> = ({ children, initialUser = null }) => {
  const persisted = useMemo(
    () => (initialUser === null ? readPersistedState() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const initialUsers = Array.isArray(persisted?.platformUsers)
    ? persisted.platformUsers
    : INITIAL_PLATFORM_USERS;

  const resolvedPersistedUser = useMemo(() => {
    if (initialUser !== null) return initialUser;
    const saved = persisted?.currentUser;
    if (!saved) return null;
    const matching = initialUsers.find((u) => u.id === saved.id);
    if (matching && matching.status === 'suspended') return null;
    return saved;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [language, setLanguage] = useState<Language>(
    persisted?.language || persisted?.systemSettings?.defaultLanguage || 'fr'
  );
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(resolvedPersistedUser);
  const isAuthenticated = Boolean(currentUser);
  const [analyzedFiles, setAnalyzedFiles] = useState<AnalyzedFileItem[]>(INITIAL_ANALYZED_FILES);
  const [transactions, setTransactions] = useState<BankTransaction[]>(INITIAL_TRANSACTIONS);
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>(INITIAL_ANOMALIES);
  const [documents, setDocuments] = useState<ManagedDocument[]>(
    Array.isArray(persisted?.documents) ? persisted.documents : INITIAL_DOCUMENTS
  );
  const [clientRequests, setClientRequests] = useState<ClientRequest[]>(
    Array.isArray(persisted?.clientRequests) ? persisted.clientRequests : INITIAL_CLIENT_REQUESTS
  );
  const [validations, setValidations] = useState<ValidationItem[]>(INITIAL_VALIDATIONS);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(
    Array.isArray(persisted?.activityLogs) ? persisted.activityLogs : INITIAL_ACTIVITY_LOGS
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    Array.isArray(persisted?.notifications) ? persisted.notifications : INITIAL_NOTIFICATIONS
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [autoThreshold, setAutoThreshold] = useState<number>(
    typeof persisted?.autoThreshold === 'number'
      ? persisted.autoThreshold
      : persisted?.systemSettings?.ocrConfidenceThreshold ?? 92
  );
  const [requireValidationForAll, setRequireValidationForAll] = useState<boolean>(
    typeof persisted?.requireValidationForAll === 'boolean'
      ? persisted.requireValidationForAll
      : persisted?.systemSettings?.requireHumanValidation ?? true
  );
  // Phase 2 Admin & Shared Multi-Role State
  const [platformUsers, setPlatformUsers] = useState<PlatformUser[]>(initialUsers);
  const [accountants, setAccountants] = useState<AccountantProfile[]>(
    Array.isArray(persisted?.accountants) ? persisted.accountants : INITIAL_ACCOUNTANTS
  );
  const [clientCompanies, setClientCompanies] = useState<ClientCompany[]>(
    Array.isArray(persisted?.clientCompanies) ? persisted.clientCompanies : INITIAL_CLIENT_COMPANIES
  );
  const [rolePermissions, setRolePermissions] = useState<RolePermissionsMap>(
    persisted?.rolePermissions || INITIAL_ROLE_PERMISSIONS
  );
  const [globalEvents, setGlobalEvents] = useState<GlobalMonitoringEvent[]>(
    Array.isArray(persisted?.globalEvents) ? persisted.globalEvents : INITIAL_GLOBAL_EVENTS
  );
  const [systemSettings, setSystemSettings] = useState<SystemSettingsConfig>(
    persisted?.systemSettings || INITIAL_SYSTEM_SETTINGS
  );
  // Phase 3 Client Portal State
  const [missingDocRequests, setMissingDocRequests] = useState<MissingDocumentRequest[]>(
    Array.isArray(persisted?.missingDocRequests)
      ? persisted.missingDocRequests
      : INITIAL_MISSING_DOC_REQUESTS
  );
  const [clientMessages, setClientMessages] = useState<ClientMessage[]>(
    Array.isArray(persisted?.clientMessages) ? persisted.clientMessages : INITIAL_CLIENT_MESSAGES
  );
  // Phase 4 Tunisian Accounting Workspace State
  const [onboardingDocs, setOnboardingDocs] = useState<OnboardingDocument[]>(
    Array.isArray(persisted?.onboardingDocs) ? persisted.onboardingDocs : INITIAL_ONBOARDING_DOCUMENTS
  );
  const [clientFolders, setClientFolders] = useState<ClientFolder[]>(
    Array.isArray(persisted?.clientFolders) ? persisted.clientFolders : INITIAL_CLIENT_FOLDERS
  );
  const [clientFiles, setClientFiles] = useState<ClientFile[]>(
    Array.isArray(persisted?.clientFiles) ? persisted.clientFiles : INITIAL_CLIENT_FILES
  );
  const [accountingPeriods, setAccountingPeriods] = useState<AccountingPeriod[]>(
    Array.isArray(persisted?.accountingPeriods)
      ? persisted.accountingPeriods
      : INITIAL_ACCOUNTING_PERIODS
  );
  const [accountingTasks, setAccountingTasks] = useState<AccountingTask[]>(
    Array.isArray(persisted?.accountingTasks) ? persisted.accountingTasks : INITIAL_ACCOUNTING_TASKS
  );
  // Phase 5 Tunisian Invoicing State
  const [commercialCustomers, setCommercialCustomers] = useState<CommercialCustomer[]>(
    Array.isArray(persisted?.commercialCustomers)
      ? persisted.commercialCustomers
      : INITIAL_COMMERCIAL_CUSTOMERS
  );
  const [commercialSuppliers, setCommercialSuppliers] = useState<CommercialSupplier[]>(
    Array.isArray(persisted?.commercialSuppliers)
      ? persisted.commercialSuppliers
      : INITIAL_COMMERCIAL_SUPPLIERS
  );
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>(
    Array.isArray(persisted?.catalogProducts)
      ? persisted.catalogProducts
      : INITIAL_CATALOG_PRODUCTS
  );
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>(
    Array.isArray(persisted?.salesInvoices) ? persisted.salesInvoices : INITIAL_SALES_INVOICES
  );
  const [salesQuotes, setSalesQuotes] = useState<SalesQuote[]>(
    Array.isArray(persisted?.salesQuotes) ? persisted.salesQuotes : INITIAL_SALES_QUOTES
  );
  const [deliveryNotes, setDeliveryNotes] = useState<DeliveryNote[]>(
    Array.isArray(persisted?.deliveryNotes) ? persisted.deliveryNotes : INITIAL_DELIVERY_NOTES
  );
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>(
    Array.isArray(persisted?.creditNotes) ? persisted.creditNotes : INITIAL_CREDIT_NOTES
  );
  const [invoicePayments, setInvoicePayments] = useState<InvoicePayment[]>(
    Array.isArray(persisted?.invoicePayments)
      ? persisted.invoicePayments
      : INITIAL_INVOICE_PAYMENTS
  );
  const [invoicingSettings, setInvoicingSettings] = useState<ClientInvoicingSettings[]>(
    Array.isArray(persisted?.invoicingSettings)
      ? persisted.invoicingSettings
      : INITIAL_INVOICING_SETTINGS
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage || initialUser !== null) return;
    try {
      const payload: PersistedWorkspace = {
        currentUser,
        language,
        platformUsers,
        accountants,
        clientCompanies,
        onboardingDocs,
        clientFolders,
        clientFiles,
        accountingPeriods,
        accountingTasks,
        clientRequests,
        missingDocRequests,
        clientMessages,
        documents,
        rolePermissions,
        systemSettings,
        globalEvents,
        activityLogs,
        notifications,
        autoThreshold,
        requireValidationForAll,
        commercialCustomers,
        commercialSuppliers,
        catalogProducts,
        salesInvoices,
        salesQuotes,
        deliveryNotes,
        creditNotes,
        invoicePayments,
        invoicingSettings,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }, [
    initialUser,
    currentUser,
    language,
    platformUsers,
    accountants,
    clientCompanies,
    onboardingDocs,
    clientFolders,
    clientFiles,
    accountingPeriods,
    accountingTasks,
    clientRequests,
    missingDocRequests,
    clientMessages,
    documents,
    rolePermissions,
    systemSettings,
    globalEvents,
    activityLogs,
    notifications,
    autoThreshold,
    requireValidationForAll,
    commercialCustomers,
    commercialSuppliers,
    catalogProducts,
    salesInvoices,
    salesQuotes,
    deliveryNotes,
    creditNotes,
    invoicePayments,
    invoicingSettings,
  ]);

  const isRTL = language === 'ar';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
  }, [language, isRTL]);

  const addToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const logActivity = (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => {
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const newLog: ActivityLogEntry = {
      ...entry,
      id: `LOG-${902 + activityLogs.length}`,
      timestamp,
    };
    setActivityLogs((prev) => [newLog, ...prev]);
  };

  const handleValidationDecision = (id: string, decision: ValidationStatus, note?: string) => {
    const target = validations.find((v) => v.id === id);
    if (!target) return;

    setValidations((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: decision, reviewerNote: note } : item
      )
    );

    // Propagate status coherently to related modules
    if (decision === 'approved') {
      if (target.actionCategory === 'reconciliation') {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.relatedInvoiceNumber === target.relatedDocument.replace('.pdf', '') ||
            tx.suggestion?.invoiceNumber === target.relatedDocument.replace('.pdf', '')
              ? { ...tx, status: 'matched', matchingConfidence: Math.max(tx.matchingConfidence, 97) }
              : tx
          )
        );
      }
      if (target.id === 'VAL-108') {
        setAnomalies((prev) =>
          prev.map((a) => (a.id === 'ANO-2026-012' ? { ...a, status: 'resolved' } : a))
        );
      }
    }

    const actionVerb =
      decision === 'approved'
        ? 'Action approuvée'
        : decision === 'rejected'
        ? 'Action rejetée'
        : 'Modifications demandées';

    logActivity({
      actorType: 'user',
      actorName: 'Sarah Ben Ali',
      action: `${actionVerb} — ${target.pendingAction}`,
      relatedDocument: target.relatedDocument,
      client: target.client,
      result: note ? `Note : ${note}` : target.aiRecommendation,
      approvalStatus:
        decision === 'approved'
          ? 'approved'
          : decision === 'rejected'
          ? 'rejected'
          : 'changes_requested',
    });

    addToast({
      type: decision === 'approved' ? 'success' : decision === 'rejected' ? 'warning' : 'info',
      title:
        decision === 'approved'
          ? 'Validation approuvée'
          : decision === 'rejected'
          ? 'Action rejetée'
          : 'Modifications demandées',
      description: `${target.client} — ${target.relatedDocument}`,
    });
  };

  const handleReconciliationAction = (
    txId: string,
    action: 'confirm' | 'reject' | 'review'
  ) => {
    const target = transactions.find((tx) => tx.id === txId);
    if (!target) return;

    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        if (action === 'confirm') {
          return {
            ...tx,
            status: 'matched',
            relatedInvoiceNumber: tx.suggestion?.invoiceNumber || tx.relatedInvoiceNumber,
            matchingConfidence: 99,
            reviewed: true,
          };
        }
        if (action === 'reject') {
          return {
            ...tx,
            status: 'unmatched',
            relatedInvoiceNumber: undefined,
            matchingConfidence: 0,
            reviewed: true,
          };
        }
        return { ...tx, reviewed: true };
      })
    );

    const agentName: AgentId = 'reconciliation';
    logActivity({
      actorType: 'user',
      actorName: 'Sarah Ben Ali',
      agentId: agentName,
      action:
        action === 'confirm'
          ? `Rapprochement confirmé (${target.bankReference})`
          : action === 'reject'
          ? `Suggestion IA rejetée (${target.bankReference})`
          : `Transaction marquée comme vérifiée (${target.bankReference})`,
      relatedDocument: target.suggestion?.invoiceNumber || target.bankReference,
      client: target.client,
      result: `${target.amount.toFixed(3)} TND — ${target.description}`,
      approvalStatus: action === 'reject' ? 'rejected' : 'approved',
    });

    addToast({
      type: action === 'reject' ? 'warning' : 'success',
      title:
        action === 'confirm'
          ? 'Rapprochement confirmé'
          : action === 'reject'
          ? 'Suggestion rejetée'
          : 'Marquée comme vérifiée',
      description: `${target.description} (${target.amount.toFixed(3)} TND)`,
    });
  };

  const updateAnomalyStatus = (id: string, status: AnomalyStatus) => {
    const target = anomalies.find((a) => a.id === id);
    if (!target) return;

    setAnomalies((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    logActivity({
      actorType: 'user',
      actorName: 'Sarah Ben Ali',
      action: `Statut anomalie ${id} mis à jour (${status})`,
      relatedDocument: target.relatedDocuments[0] || id,
      client: target.client,
      result: target.type,
      approvalStatus: status === 'resolved' ? 'approved' : 'auto_logged',
    });
    addToast({
      type: 'success',
      title: `Anomalie ${id} mise à jour`,
      description: `${target.supplier} — ${status === 'resolved' ? 'Résolue' : status}`,
    });
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  // Baseline dashboard numbers from specification: 248 docs, 186 reconciled, 12 anomalies, 8 validations
  // Plus live deltas from user interactions!
  const kpis = useMemo(() => {
    const baseDocs = 248 + (documents.length - INITIAL_DOCUMENTS.length) + (analyzedFiles.length - INITIAL_ANALYZED_FILES.length);
    const initialMatchedCount = INITIAL_TRANSACTIONS.filter((tx) => tx.status === 'matched').length;
    const currentMatchedCount = transactions.filter((tx) => tx.status === 'matched').length;
    const reconciled = 186 + (currentMatchedCount - initialMatchedCount);
    const openAnomaliesCount = anomalies.filter((a) => a.status !== 'resolved' && a.status !== 'dismissed').length;
    const initialOpenAnomalies = INITIAL_ANOMALIES.filter((a) => a.status !== 'resolved' && a.status !== 'dismissed').length;
    const totalAnomaliesDisplay = Math.max(0, 12 + (openAnomaliesCount - initialOpenAnomalies));
    const pendingValidations = validations.filter((v) => v.status === 'pending').length;

    return {
      documentsAnalyzed: baseDocs,
      transactionsReconciled: reconciled,
      anomaliesDetected: totalAnomaliesDisplay,
      pendingValidations,
    };
  }, [documents.length, analyzedFiles.length, transactions, anomalies, validations]);

  const formatNowTimestamp = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
  };

  const addGlobalEvent = (event: Omit<GlobalMonitoringEvent, 'id' | 'timestamp'>) => {
    setGlobalEvents((prev) => [
      {
        ...event,
        id: nextId('EVT'),
        timestamp: formatNowTimestamp(),
      },
      ...prev,
    ]);
  };

  const toAuthUser = (user: PlatformUser): AuthUser => {
    const initials =
      user.initials ||
      user.name
        .trim()
        .split(/\s+/)
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabelFr:
        user.jobTitle ||
        (user.role === 'admin'
          ? 'Administrateur Plateforme'
          : user.role === 'accountant'
          ? 'Expert-Comptable'
          : 'Espace Client'),
      roleLabelEn:
        user.role === 'admin'
          ? 'Platform Administrator'
          : user.role === 'accountant'
          ? 'Accountant'
          : 'Client Portal',
      roleLabelAr:
        user.role === 'admin' ? 'مدير المنصة' : user.role === 'accountant' ? 'محاسب' : 'فضاء الحريف',
      initials,
      phone: user.phone,
      jobTitle: user.jobTitle,
      avatarColor: user.avatarColor,
      companyName: user.companyName,
      clientId: user.clientId,
      accountantId:
        user.accountantId ||
        (user.role === 'accountant'
          ? accountants.find((a) => a.email.toLowerCase() === user.email.toLowerCase())?.id
          : undefined),
      isDemo: true,
    };
  };

  const loginAsRole = (role: UserRole): AuthUser | null => {
    const baseDemo = DEMO_ACCOUNTS[role];
    const matchedUser = platformUsers.find(
      (u) => u.id === baseDemo.id || u.email.toLowerCase() === baseDemo.email.toLowerCase()
    );
    if (matchedUser?.status === 'suspended') {
      addToast({
        type: 'error',
        title: 'Compte suspendu',
        description: 'Ce compte a été suspendu par l’administrateur.',
      });
      return null;
    }
    const account = matchedUser ? toAuthUser(matchedUser) : baseDemo;
    setCurrentUser(account);
    setPlatformUsers((prev) =>
      prev.map((u) => (u.id === account.id ? { ...u, lastLogin: formatNowTimestamp() } : u))
    );
    addGlobalEvent({
      userName: account.name,
      userRole: account.role,
      category: 'login',
      action: `Connexion démo (${account.role})`,
      target: account.companyName || account.email,
      details: `Session ouverte via sélecteur démo`,
      severity: 'info',
      ipAddress: '197.14.88.21',
    });
    return account;
  };

  const loginWithEmail = (
    email: string,
    _fallbackRole: UserRole = 'accountant',
    password?: string
  ): AuthUser | null => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      addToast({
        type: 'error',
        title: 'E-mail requis',
        description: 'Veuillez saisir une adresse e-mail valide.',
      });
      return null;
    }

    const matchedUser = platformUsers.find((u) => u.email.toLowerCase() === normalized);
    if (!matchedUser) {
      addToast({
        type: 'error',
        title: 'Compte introuvable',
        description: 'Aucun utilisateur enregistré ne correspond à cette adresse e-mail.',
      });
      return null;
    }

    if (matchedUser.status === 'suspended') {
      addToast({
        type: 'error',
        title: 'Compte suspendu',
        description: 'Ce compte a été suspendu par l’administrateur.',
      });
      return null;
    }

    const expectedPassword = matchedUser.password || 'comptaflow2026';
    const isDefaultDemoSentinel =
      password === '••••••••••••' &&
      !matchedUser.password &&
      Object.values(DEMO_ACCOUNTS).some((acc) => acc.email.toLowerCase() === normalized);

    if (password !== undefined && !isDefaultDemoSentinel && password !== expectedPassword) {
      addToast({
        type: 'error',
        title: 'Mot de passe incorrect',
        description: 'Vérifiez votre mot de passe (démo par défaut : comptaflow2026).',
      });
      return null;
    }

    const authUser = toAuthUser(matchedUser);
    setCurrentUser(authUser);
    setPlatformUsers((prev) =>
      prev.map((u) => (u.id === matchedUser.id ? { ...u, lastLogin: formatNowTimestamp() } : u))
    );
    addGlobalEvent({
      userName: authUser.name,
      userRole: authUser.role,
      category: 'login',
      action: 'Connexion utilisateur',
      target: authUser.email,
      details: `Authentification simulée (${authUser.role})`,
      severity: 'info',
      ipAddress: '197.14.88.21',
    });
    return authUser;
  };

  const updateMyProfile: AppContextValue['updateMyProfile'] = (patch) => {
    if (!currentUser) return;
    const initials = patch.name
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    setCurrentUser({
      ...currentUser,
      name: patch.name.trim(),
      email: patch.email.trim(),
      phone: patch.phone.trim(),
      jobTitle: patch.jobTitle,
      avatarColor: patch.avatarColor || currentUser.avatarColor,
      initials,
      roleLabelFr: patch.jobTitle || currentUser.roleLabelFr,
    });

    setPlatformUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              name: patch.name.trim(),
              email: patch.email.trim(),
              phone: patch.phone.trim(),
              jobTitle: patch.jobTitle,
              avatarColor: patch.avatarColor,
              initials,
            }
          : u
      )
    );

    addGlobalEvent({
      userName: patch.name.trim(),
      userRole: currentUser.role,
      category: 'security',
      action: 'Profil utilisateur modifié',
      target: patch.email.trim(),
      details: `Mise à jour des informations personnelles (${currentUser.role})`,
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: 'Profil mis à jour',
      description: 'Vos informations personnelles ont été enregistrées.',
    });
  };

  const changePassword: AppContextValue['changePassword'] = (
    currentPassword,
    newPassword
  ) => {
    if (!currentUser) return false;
    if (newPassword.trim().length < 6) {
      addToast({
        type: 'warning',
        title: 'Mot de passe trop court',
        description: 'Veuillez choisir au moins 6 caractères.',
      });
      return false;
    }
    const existing = platformUsers.find((u) => u.id === currentUser.id);
    const expectedCurrent = existing?.password || 'comptaflow2026';
    if (currentPassword !== expectedCurrent && currentPassword !== '••••••••••••') {
      addToast({
        type: 'error',
        title: 'Mot de passe actuel incorrect',
      });
      return false;
    }
    setPlatformUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, password: newPassword } : u))
    );
    addToast({
      type: 'success',
      title: 'Mot de passe modifié (simulation)',
      description: 'Le nouveau mot de passe est actif pour cette session démo.',
    });
    return true;
  };

  const resetUserPasswordSimulation = (email: string) => {
    const normalized = email.trim().toLowerCase();
    setPlatformUsers((prev) =>
      prev.map((u) => (u.email.toLowerCase() === normalized ? { ...u, password: 'Demo@2026!' } : u))
    );
    addToast({
      type: 'success',
      title: 'Lien de réinitialisation envoyé (simulation)',
      description: `Un e-mail sécurisé a été simulé pour ${email}.`,
    });
  };

  const logout = () => {
    if (currentUser) {
      addGlobalEvent({
        userName: currentUser.name,
        userRole: currentUser.role,
        category: 'login',
        action: 'Déconnexion utilisateur',
        target: currentUser.email,
        details: 'Session fermée manuellement',
        severity: 'info',
      });
    }
    setCurrentUser(null);
  };

  const createPlatformUser = (
    user: Omit<PlatformUser, 'id' | 'createdAt' | 'lastLogin'>
  ) => {
    const created: PlatformUser = {
      ...user,
      id: nextId('usr'),
      createdAt: new Date().toISOString().slice(0, 10),
      lastLogin: 'Jamais connecté',
    };
    setPlatformUsers((prev) => [created, ...prev]);
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: 'Création compte utilisateur',
      target: created.email,
      details: `Rôle attribué : ${created.role}`,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Utilisateur créé',
      description: `${created.name} (${created.role}) ajouté à la plateforme.`,
    });
  };

  const updatePlatformUser = (id: string, patch: Partial<PlatformUser>) => {
    const target = platformUsers.find((u) => u.id === id);
    if (!target) return;
    const sanitizedPatch = { ...patch };
    if (sanitizedPatch.role && sanitizedPatch.role !== 'client') {
      sanitizedPatch.clientId = undefined;
      sanitizedPatch.companyName = undefined;
    }
    const updatedUser: PlatformUser = { ...target, ...sanitizedPatch };
    setPlatformUsers((prev) => prev.map((u) => (u.id === id ? updatedUser : u)));
    if (currentUser && currentUser.id === id) {
      setCurrentUser(toAuthUser(updatedUser));
    }
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: 'Mise à jour profil utilisateur',
      target: target.email,
      details: patch.role ? `Rôle mis à jour : ${patch.role}` : 'Informations modifiées',
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Utilisateur mis à jour',
      description: patch.name || target.name,
    });
  };

  const toggleUserStatus = (id: string, nextStatus: UserAccountStatus) => {
    const target = platformUsers.find((u) => u.id === id);
    if (!target) return;
    setPlatformUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, status: nextStatus } : u))
    );
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: nextStatus === 'suspended' ? 'Suspension compte' : 'Activation compte',
      target: target.email,
      details: `Statut changé à ${nextStatus}`,
      severity: nextStatus === 'suspended' ? 'warning' : 'info',
    });
    addToast({
      type: nextStatus === 'suspended' ? 'warning' : 'success',
      title: nextStatus === 'suspended' ? 'Compte suspendu' : 'Compte activé',
      description: target.name,
    });
  };

  const createAccountant = (acc: Omit<AccountantProfile, 'id'>) => {
    const accId = nextId('acc');
    const created: AccountantProfile = {
      ...acc,
      id: accId,
    };
    setAccountants((prev) => [created, ...prev]);
    const normalizedEmail = acc.email.trim().toLowerCase();
    if (normalizedEmail && !platformUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      const linkedUser: PlatformUser = {
        id: nextId('usr'),
        name: acc.name.trim(),
        email: normalizedEmail,
        phone: acc.phone.trim(),
        role: 'accountant',
        status: acc.status === 'inactive' ? 'suspended' : 'active',
        createdAt: new Date().toISOString().slice(0, 10),
        lastLogin: 'Jamais connecté',
        accountantId: accId,
        jobTitle: acc.title,
      };
      setPlatformUsers((prev) => [linkedUser, ...prev]);
    }
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'accountant_action',
      action: 'Nouveau profil comptable ajouté',
      target: created.name,
      details: created.title,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Comptable ajouté',
      description: created.name,
    });
  };

  const updateAccountant = (id: string, patch: Partial<AccountantProfile>) => {
    const target = accountants.find((a) => a.id === id);
    if (!target) return;
    setAccountants((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    addToast({
      type: 'success',
      title: 'Profil comptable mis à jour',
      description: patch.name || target.name,
    });
  };

  const assignClientsToAccountant = (accountantId: string, clientIds: string[]) => {
    const acc = accountants.find((a) => a.id === accountantId);
    if (!acc) return;

    setAccountants((prev) =>
      prev.map((a) => {
        if (a.id === accountantId) {
          return { ...a, assignedClientIds: clientIds };
        }
        return {
          ...a,
          assignedClientIds: a.assignedClientIds.filter((cid) => !clientIds.includes(cid)),
        };
      })
    );

    setClientCompanies((prev) =>
      prev.map((c) => {
        if (clientIds.includes(c.id)) {
          return { ...c, assignedAccountantId: accountantId };
        }
        if (c.assignedAccountantId === accountantId && !clientIds.includes(c.id)) {
          return { ...c, assignedAccountantId: '' };
        }
        return c;
      })
    );

    setClientRequests((prev) =>
      prev.map((r) =>
        r.clientId && clientIds.includes(r.clientId)
          ? { ...r, assignedAccountantId: accountantId }
          : r
      )
    );
    setMissingDocRequests((prev) =>
      prev.map((m) =>
        clientIds.includes(m.clientId)
          ? { ...m, accountantId, accountantName: acc.name }
          : m
      )
    );
    setAccountingTasks((prev) =>
      prev.map((tk) =>
        clientIds.includes(tk.clientId)
          ? { ...tk, assignedAccountantId: accountantId }
          : tk
      )
    );

    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'accountant_action',
      action: 'Affectation portefeuille clients',
      target: acc.name,
      details: `${clientIds.length} entreprise(s) assignée(s)`,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Portefeuille mis à jour',
      description: `${clientIds.length} client(s) assigné(s) à ${acc.name}.`,
    });
  };

  const createClientCompany = (company: Omit<ClientCompany, 'id' | 'createdAt'>) => {
    const created: ClientCompany = {
      ...company,
      id: `comp-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setClientCompanies((prev) => [created, ...prev]);
    if (created.assignedAccountantId) {
      setAccountants((prev) =>
        prev.map((a) =>
          a.id === created.assignedAccountantId
            ? { ...a, assignedClientIds: [...a.assignedClientIds, created.id] }
            : a
        )
      );
    }
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: 'Nouvelle entreprise cliente créée',
      target: `${created.name} (${created.matriculeFiscal})`,
      details: `Secteur : ${created.sector}`,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Entreprise créée',
      description: `${created.name} est prête pour le portail client.`,
    });
  };

  const updateClientCompany = (id: string, patch: Partial<ClientCompany>) => {
    const existing = clientCompanies.find((c) => c.id === id);
    if (!existing) return;
    setClientCompanies((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

    if (patch.name && patch.name !== existing.name) {
      const nextName = patch.name;
      setPlatformUsers((prev) =>
        prev.map((u) => (u.clientId === id ? { ...u, companyName: nextName } : u))
      );
      setClientRequests((prev) =>
        prev.map((r) => (r.clientId === id ? { ...r, clientName: nextName } : r))
      );
      setMissingDocRequests((prev) =>
        prev.map((m) => (m.clientId === id ? { ...m, companyName: nextName } : m))
      );
      setAccountingTasks((prev) =>
        prev.map((tk) => (tk.clientId === id ? { ...tk, companyName: nextName } : tk))
      );
      setDocuments((prev) =>
        prev.map((d) => (d.clientId === id ? { ...d, client: nextName } : d))
      );
    }

    if (
      patch.assignedAccountantId !== undefined &&
      patch.assignedAccountantId !== existing.assignedAccountantId
    ) {
      setAccountants((prev) =>
        prev.map((a) => {
          if (a.id === patch.assignedAccountantId) {
            return {
              ...a,
              assignedClientIds: a.assignedClientIds.includes(id)
                ? a.assignedClientIds
                : [...a.assignedClientIds, id],
            };
          }
          return {
            ...a,
            assignedClientIds: a.assignedClientIds.filter((cid) => cid !== id),
          };
        })
      );
    }

    addToast({
      type: 'success',
      title: 'Dossier client mis à jour',
      description: patch.name || existing.name,
    });
  };

  const toggleRolePermission = (role: UserRole, permission: PermissionKey) => {
    setRolePermissions((prev) => {
      const nextVal = !prev[role][permission];
      return {
        ...prev,
        [role]: {
          ...prev[role],
          [permission]: nextVal,
        },
      };
    });
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: 'Modification matrice RBAC',
      target: `${role} · ${permission}`,
      details: 'Permission modifiée depuis Rôles & Permissions',
      severity: 'warning',
    });
    addToast({
      type: 'info',
      title: 'Permission mise à jour',
      description: `${role.toUpperCase()} · ${permission}`,
    });
  };

  const resetRolePermissions = () => {
    setRolePermissions(INITIAL_ROLE_PERMISSIONS);
    addToast({
      type: 'info',
      title: 'Permissions réinitialisées',
      description: 'Matrice RBAC restaurée aux valeurs par défaut.',
    });
  };

  const updateSystemSettings = (next: SystemSettingsConfig) => {
    setSystemSettings(next);
    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: 'Mise à jour paramètres système',
      target: next.platformName,
      details: `Seuil OCR : ${next.ocrConfidenceThreshold}% · Rétention : ${next.auditRetentionYears} ans`,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Paramètres système enregistrés',
      description: 'La configuration globale de la plateforme a été appliquée.',
    });
  };

  /* ======================================================
     PHASE 3 SHARED WORKFLOWS (CLIENT <-> ACCOUNTANT <-> ADMIN)
     ====================================================== */

  const submitClientRequest: AppContextValue['submitClientRequest'] = (payload) => {
    const clientId = currentUser?.clientId || clientCompanies[0]?.id;
    const company = clientCompanies.find((c) => c.id === clientId);
    if (!company) return null;

    const assignedAcc = accountants.find((a) => a.id === company.assignedAccountantId);
    const reqNum =
      clientRequests.reduce((max, r) => {
        const parsed = Number.parseInt(r.id.replace('REQ-', ''), 10);
        return Number.isNaN(parsed) ? max : Math.max(max, parsed);
      }, 407) + 1;
    const reqId = `REQ-${reqNum}`;
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = formatNowTimestamp();

    const createdDocs: ManagedDocument[] = payload.files.map((f) => ({
      id: nextId('doc'),
      fileName: f.fileName,
      fileType: f.fileType,
      fileSize: f.fileSize,
      category:
        payload.requestType === 'bank_analysis'
          ? 'bank_statements'
          : payload.requestType === 'tax_documentation'
          ? 'tax_documents'
          : 'invoices',
      client: company.name,
      clientId: company.id,
      uploadedByUserId: currentUser?.id,
      uploadedByRole: 'client',
      uploadDate: today,
      status: 'processing',
      clientVisible: true,
      summary: `Transmis avec la demande ${reqId} (${payload.subject}).`,
    }));

    if (createdDocs.length > 0) {
      setDocuments((prev) => [...createdDocs, ...prev]);
      const nowYear = new Date().getFullYear();
      const nowMonth = new Date().getMonth() + 1;
      const reqFiles: ClientFile[] = createdDocs.map((d) => ({
        id: d.id.replace(/^doc-/, 'cf-'),
        clientId: company.id,
        folderKey:
          payload.requestType === 'tax_documentation'
            ? '04_declarations_fiscales'
            : '02_comptabilite_mensuelle',
        subCategoryLabel:
          payload.requestType === 'bank_analysis'
            ? 'Relevés bancaires'
            : payload.requestType === 'tax_documentation'
            ? 'Déclarations mensuelles'
            : 'Pièces justificatives',
        monthlyCategory:
          payload.requestType === 'bank_analysis'
            ? 'releves_bancaires'
            : 'pieces_justificatives',
        year: nowYear,
        month: nowMonth,
        fileName: d.fileName,
        fileType: d.fileType,
        fileSize: d.fileSize,
        uploadDate: today,
        uploadedBy: currentUser?.name || company.contactPerson,
        uploadedByRole: 'client',
        status: 'processing',
        clientVisible: true,
        history: [{ date: nowTime, actor: currentUser?.name || company.contactPerson, action: `Joint à la demande ${reqId}` }],
      }));
      setClientFiles((prev) => [...reqFiles, ...prev]);
    }

    const timeline: NonNullable<ClientRequest['timeline']> = [
      {
        id: `tl-${reqId}-1`,
        requestId: reqId,
        stepKey: 'submitted',
        title: 'Demande soumise',
        description: `Votre demande « ${payload.subject} » a été enregistrée.`,
        date: nowTime,
        status: 'completed',
        actorLabel: currentUser?.name || company.contactPerson,
      },
      {
        id: `tl-${reqId}-2`,
        requestId: reqId,
        stepKey: 'docs_received',
        title: 'Documents initiaux reçus',
        description:
          createdDocs.length > 0
            ? `${createdDocs.length} pièce(s) transmise(s) avec la demande.`
            : 'Aucune pièce jointe initiale — traitement textuel démarré.',
        date: nowTime,
        status: 'completed',
        actorLabel: company.name,
      },
      {
        id: `tl-${reqId}-3`,
        requestId: reqId,
        stepKey: 'ai_analysis',
        title: 'Analyse documentaire en cours',
        description: 'Pré-analyse des documents et préparation du dossier.',
        date: 'En cours',
        status: 'current',
        actorLabel: 'ComptaFlow IA',
      },
      {
        id: `tl-${reqId}-4`,
        requestId: reqId,
        stepKey: 'accountant_review',
        title: 'Examen par votre comptable',
        description: `${assignedAcc?.name || 'Votre comptable'} va vérifier votre dossier.`,
        date: 'À venir',
        status: 'upcoming',
        actorLabel: assignedAcc?.name || 'Cabinet comptable',
      },
      {
        id: `tl-${reqId}-5`,
        requestId: reqId,
        stepKey: 'missing_docs_requested',
        title: 'Pièces complémentaires',
        description: 'Demandées uniquement si des justificatifs manquent.',
        date: 'Si applicable',
        status: 'upcoming',
        actorLabel: assignedAcc?.name || 'Cabinet comptable',
      },
      {
        id: `tl-${reqId}-6`,
        requestId: reqId,
        stepKey: 'validation_completed',
        title: 'Validation effectuée',
        description: 'Validation finale par votre expert-comptable.',
        date: 'À venir',
        status: 'upcoming',
        actorLabel: assignedAcc?.name || 'Cabinet comptable',
      },
      {
        id: `tl-${reqId}-7`,
        requestId: reqId,
        stepKey: 'completed',
        title: 'Demande clôturée',
        description: 'Traitement terminé et archivé.',
        date: 'À venir',
        status: 'upcoming',
        actorLabel: 'ComptaFlow AI',
      },
    ];

    const newReq: ClientRequest = {
      id: reqId,
      clientId: company.id,
      assignedAccountantId: company.assignedAccountantId,
      clientName: company.name,
      contactEmail: company.email,
      subject: payload.subject.trim(),
      category: payload.category,
      requestType: payload.requestType,
      period: payload.period,
      dateReceived: today,
      priority: payload.priority,
      status: 'received',
      originalMessage: payload.description.trim(),
      aiInterpretation: `Nouvelle demande soumise via le Portail Client (${payload.category} · Période : ${payload.period}). ${createdDocs.length} pièce(s) jointe(s) prête(s) pour analyse.`,
      requiredDocuments: createdDocs.map((d) => d.fileName),
      receivedDocuments: createdDocs.map((d) => d.fileName),
      missingDocuments: [],
      suggestedResponse: `Bonjour ${currentUser?.name?.split(' ')[0] || ''},\n\nNous avons bien reçu votre demande « ${payload.subject} » (${reqId}). ${assignedAcc?.name || 'Notre équipe'} prend en charge l’analyse de votre dossier.\n\nBien cordialement,\n${assignedAcc?.name || 'Cabinet ComptaFlow AI'}`,
      attachedDocumentIds: createdDocs.map((d) => d.id),
      timeline,
    };

    setClientRequests((prev) => [newReq, ...prev]);

    setNotifications((prev) => [
      {
        id: nextId('notif'),
        title: `Nouvelle demande client : ${reqId}`,
        description: `${company.name} — ${newReq.subject}`,
        time: 'À l’instant',
        read: false,
        route: '/requests',
        severity: payload.priority === 'urgent' ? 'warning' : 'info',
        clientId: company.id,
      },
      ...prev,
    ]);

    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || company.contactPerson,
      action: `Nouvelle demande soumise (${reqId})`,
      relatedDocument: createdDocs[0]?.fileName || reqId,
      client: company.name,
      result: `${newReq.subject} (${createdDocs.length} pièce(s))`,
      approvalStatus: 'auto_logged',
    });

    addGlobalEvent({
      userName: currentUser?.name || company.contactPerson,
      userRole: 'client',
      category: 'client_request',
      action: `Nouvelle demande client (${reqId})`,
      target: `${company.name} · ${newReq.subject}`,
      details: `${createdDocs.length} document(s) joint(s) · Période ${payload.period}`,
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: `Demande ${reqId} transmise`,
      description: `${assignedAcc?.name || 'Votre comptable'} a été notifié(e).`,
    });

    return newReq;
  };

  const requestMissingDocumentFromClient: AppContextValue['requestMissingDocumentFromClient'] = ({
    requestId,
    clientId: explicitClientId,
    documentName,
    reason,
    deadline,
  }) => {
    const req = requestId ? clientRequests.find((r) => r.id === requestId) : undefined;
    const targetClientId = req?.clientId || explicitClientId;
    const company = clientCompanies.find(
      (c) => (targetClientId && c.id === targetClientId) || (req && c.name === req.clientName)
    );
    if (!req && !company) return;

    const resolvedClientId = req?.clientId || company?.id || '';
    const resolvedCompanyName = req?.clientName || company?.name || 'Entreprise cliente';
    const resolvedReqId = req?.id || 'DOSSIER-MENSUEL';
    const resolvedSubject = req?.subject || `Demande de pièce comptable (${resolvedCompanyName})`;
    const accountantId =
      req?.assignedAccountantId || company?.assignedAccountantId || 'acc-1';
    const accName =
      accountants.find((a) => a.id === accountantId)?.name || currentUser?.name || 'Sarah Ben Ali';

    const newMissing: MissingDocumentRequest = {
      id: nextId('MDR'),
      clientId: resolvedClientId,
      companyName: resolvedCompanyName,
      requestId: resolvedReqId,
      requestSubject: resolvedSubject,
      accountantId,
      accountantName: accName,
      documentName: documentName.trim(),
      reason: reason.trim(),
      requestedAt: new Date().toISOString().slice(0, 10),
      deadline: deadline || undefined,
      status: 'pending',
    };

    setMissingDocRequests((prev) => [newMissing, ...prev]);

    if (req) {
      setClientRequests((prev) =>
        prev.map((r) => {
          if (r.id !== req.id) return r;
          const requiredDocuments = r.requiredDocuments.includes(documentName.trim())
            ? r.requiredDocuments
            : [...r.requiredDocuments, documentName.trim()];
          const missingDocuments = r.missingDocuments.includes(documentName.trim())
            ? r.missingDocuments
            : [...r.missingDocuments, documentName.trim()];
          return {
            ...r,
            status: 'waiting_documents',
            requiredDocuments,
            missingDocuments,
            timeline: r.timeline?.map((step) =>
              step.stepKey === 'missing_docs_requested'
                ? {
                    ...step,
                    status: 'attention',
                    date: formatNowTimestamp(),
                    description: `Pièce demandée : ${documentName.trim()}`,
                  }
                : step
            ),
          };
        })
      );
    }

    setNotifications((prev) => [
      {
        id: nextId('notif'),
        title: `Pièce manquante demandée (${resolvedReqId})`,
        description: `${accName} demande : ${documentName.trim()}`,
        time: 'À l’instant',
        read: false,
        route: '/requests',
        severity: 'warning',
        clientId: resolvedClientId,
      },
      ...prev,
    ]);

    logActivity({
      actorType: 'user',
      actorName: accName,
      agentId: 'assistant',
      action: `Demande de pièce manquante envoyée (${resolvedReqId})`,
      relatedDocument: documentName.trim(),
      client: resolvedCompanyName,
      result: reason.trim(),
      approvalStatus: 'auto_logged',
    });

    addGlobalEvent({
      userName: accName,
      userRole: 'accountant',
      category: 'accountant_action',
      action: `Demande pièce manquante (${resolvedReqId})`,
      target: `${resolvedCompanyName} · ${documentName.trim()}`,
      details: reason.trim(),
      severity: 'info',
    });

    addToast({
      type: 'info',
      title: 'Demande de pièce transmise au client',
      description: `${documentName.trim()} visible dans le Portail Client.`,
    });
  };

  const uploadMissingDocument: AppContextValue['uploadMissingDocument'] = (
    missingDocId,
    file
  ) => {
    const target = missingDocRequests.find((m) => m.id === missingDocId);
    if (!target) return;

    const today = new Date().toISOString().slice(0, 10);
    const nowTime = formatNowTimestamp();
    const cfId = nextId('cf');
    const docId = `doc-${cfId}`;

    const newDoc: ManagedDocument = {
      id: docId,
      fileName: file.fileName,
      fileType: file.fileType,
      fileSize: file.fileSize,
      category: 'supporting_documents',
      client: target.companyName,
      clientId: target.clientId,
      uploadedByUserId: currentUser?.id,
      uploadedByRole: 'client',
      uploadDate: today,
      status: 'processing',
      clientVisible: true,
      summary: `Pièce justificative fournie pour ${target.requestId} (${target.documentName}).`,
    };

    const newClientFile: ClientFile = {
      id: cfId,
      clientId: target.clientId,
      folderKey: '07_correspondances',
      subCategoryLabel: 'Documents complémentaires',
      fileName: file.fileName,
      fileType: file.fileType,
      fileSize: file.fileSize,
      uploadDate: today,
      uploadedBy: currentUser?.name || target.companyName,
      uploadedByRole: 'client',
      status: 'processing',
      clientVisible: true,
      history: [
        {
          date: nowTime,
          actor: currentUser?.name || target.companyName,
          action: `Pièce manquante transmise (${target.documentName})`,
        },
      ],
    };

    setDocuments((prev) => [newDoc, ...prev]);
    setClientFiles((prev) => [newClientFile, ...prev]);

    const updatedList = missingDocRequests.map((m) =>
      m.id === missingDocId
        ? {
            ...m,
            status: 'uploaded' as const,
            uploadedDocumentId: docId,
            uploadedFileName: file.fileName,
            uploadedAt: today,
          }
        : m
    );
    setMissingDocRequests(updatedList);

    const remainingPendingForReq = updatedList.filter(
      (m) => m.requestId === target.requestId && m.status === 'pending'
    ).length;

    setClientRequests((prev) =>
      prev.map((r) => {
        if (r.id !== target.requestId) return r;
        const nextMissing = r.missingDocuments.filter((d) => d !== target.documentName);
        const nextReceived = r.receivedDocuments.includes(file.fileName)
          ? r.receivedDocuments
          : [...r.receivedDocuments, `${target.documentName} (${file.fileName})`];
        const allSupplied = remainingPendingForReq === 0 && nextMissing.length === 0;
        return {
          ...r,
          receivedDocuments: nextReceived,
          missingDocuments: nextMissing,
          status: allSupplied ? 'waiting_validation' : r.status,
          attachedDocumentIds: [...(r.attachedDocumentIds || []), docId],
          timeline: r.timeline?.map((step) => {
            if (step.stepKey === 'missing_docs_requested') {
              return {
                ...step,
                status: allSupplied ? 'completed' : 'attention',
                date: nowTime,
                description: `${file.fileName} transmis par le client.`,
              };
            }
            if (step.stepKey === 'validation_completed' && allSupplied) {
              return { ...step, status: 'current', date: 'En revue' };
            }
            return step;
          }),
        };
      })
    );

    setNotifications((prev) => [
      {
        id: nextId('notif'),
        title: `Pièce reçue de ${target.companyName}`,
        description: `${file.fileName} déposé pour ${target.requestId}.`,
        time: 'À l’instant',
        read: false,
        route: '/requests',
        severity: 'success',
        clientId: target.clientId,
      },
      ...prev,
    ]);

    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || target.companyName,
      action: `Pièce manquante déposée (${target.requestId})`,
      relatedDocument: file.fileName,
      client: target.companyName,
      result: `${target.documentName} transmis au comptable`,
      approvalStatus: 'auto_logged',
    });

    addGlobalEvent({
      userName: currentUser?.name || target.companyName,
      userRole: 'client',
      category: 'upload',
      action: `Dépôt pièce manquante (${target.requestId})`,
      target: file.fileName,
      details: `${target.documentName} — ${target.companyName}`,
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: 'Document transmis au comptable',
      description: `${file.fileName} associé à ${target.requestId}.`,
    });
  };

  const uploadClientDocument: AppContextValue['uploadClientDocument'] = (payload) => {
    const clientId = currentUser?.clientId || clientCompanies[0]?.id;
    const company = clientCompanies.find((c) => c.id === clientId);
    if (!company) return null;

    const cfId = nextId('cf');
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = formatNowTimestamp();
    const nowObj = new Date();

    const doc: ManagedDocument = {
      id: `doc-${cfId}`,
      fileName: payload.fileName,
      fileType: payload.fileType,
      fileSize: payload.fileSize,
      category: payload.category,
      client: company.name,
      clientId: company.id,
      uploadedByUserId: currentUser?.id,
      uploadedByRole: 'client',
      uploadDate: today,
      status: 'processing',
      clientVisible: true,
      summary:
        payload.summary ||
        'Document importé depuis le Portail Client — en attente d’analyse IA et revue comptable.',
    };

    const cfRecord: ClientFile = {
      id: cfId,
      clientId: company.id,
      folderKey:
        payload.category === 'tax_documents'
          ? '04_declarations_fiscales'
          : '02_comptabilite_mensuelle',
      subCategoryLabel:
        payload.category === 'bank_statements'
          ? 'Relevés bancaires'
          : payload.category === 'tax_documents'
          ? 'Déclarations mensuelles'
          : payload.category === 'supporting_documents'
          ? 'Pièces justificatives'
          : "Factures d'achat",
      monthlyCategory:
        payload.category === 'bank_statements'
          ? 'releves_bancaires'
          : payload.category === 'supporting_documents'
          ? 'pieces_justificatives'
          : payload.category === 'invoices' || payload.category === 'receipts'
          ? 'factures_achat'
          : undefined,
      year: nowObj.getFullYear(),
      month: nowObj.getMonth() + 1,
      fileName: payload.fileName,
      fileType: payload.fileType,
      fileSize: payload.fileSize,
      uploadDate: today,
      uploadedBy: currentUser?.name || company.contactPerson,
      uploadedByRole: 'client',
      status: 'processing',
      clientVisible: true,
      history: [
        {
          date: nowTime,
          actor: currentUser?.name || company.contactPerson,
          action: 'Import depuis le Portail Client',
        },
      ],
    };

    setDocuments((prev) => [doc, ...prev]);
    setClientFiles((prev) => [cfRecord, ...prev]);

    setNotifications((prev) => [
      {
        id: nextId('notif'),
        title: `Nouveau document client : ${company.name}`,
        description: `${doc.fileName} prêt pour analyse documentaire.`,
        time: 'À l’instant',
        read: false,
        route: '/documents',
        severity: 'info',
        clientId: company.id,
      },
      ...prev,
    ]);

    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || company.contactPerson,
      action: `Import document depuis Portail Client`,
      relatedDocument: doc.fileName,
      client: company.name,
      result: 'Transmis au coffre documentaire du cabinet',
      approvalStatus: 'auto_logged',
    });

    addGlobalEvent({
      userName: currentUser?.name || company.contactPerson,
      userRole: 'client',
      category: 'upload',
      action: 'Import document Portail Client',
      target: doc.fileName,
      details: `${company.name} · Catégorie ${doc.category}`,
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: 'Document importé',
      description: `${doc.fileName} est désormais visible par votre comptable.`,
    });

    return doc;
  };

  const sendClientMessage: AppContextValue['sendClientMessage'] = ({
    clientId,
    content,
    senderRole,
    requestId,
    attachment,
  }) => {
    const company = clientCompanies.find((c) => c.id === clientId || c.name === clientId);
    if (!company || !content.trim()) return;

    const acc = accountants.find((a) => a.id === company.assignedAccountantId);
    let attachmentDocId = attachment?.docId;

    if (attachment && !attachmentDocId) {
      const uploaded = uploadClientDocument({
        fileName: attachment.fileName,
        fileType: attachment.fileType,
        fileSize: attachment.fileSize,
        category: 'supporting_documents',
        summary: `Pièce jointe envoyée dans la messagerie (${company.name}).`,
      });
      attachmentDocId = uploaded?.id;
    }

    const msg: ClientMessage = {
      id: nextId('MSG'),
      clientId: company.id,
      companyName: company.name,
      accountantId: company.assignedAccountantId,
      senderId:
        senderRole === 'client'
          ? currentUser?.id || 'usr-client-1'
          : acc?.id || 'usr-acc-1',
      senderName:
        senderRole === 'client'
          ? currentUser?.name || company.contactPerson
          : acc?.name || 'Sarah Ben Ali',
      senderRole,
      content: content.trim(),
      timestamp: formatNowTimestamp(),
      read: false,
      attachmentDocId,
      attachmentName: attachment?.fileName,
      requestId,
    };

    setClientMessages((prev) => [...prev, msg]);

    addGlobalEvent({
      userName: msg.senderName,
      userRole: senderRole,
      category: 'client_request',
      action:
        senderRole === 'client'
          ? 'Message envoyé au comptable'
          : 'Réponse envoyée au client',
      target: company.name,
      details: msg.content.slice(0, 90),
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: 'Message envoyé',
      description:
        senderRole === 'client'
          ? `Transmis à ${acc?.name || 'votre comptable'}.`
          : `Transmis à ${company.name}.`,
    });
  };

  const markClientMessagesRead: AppContextValue['markClientMessagesRead'] = useCallback(
    (clientId, readerRole) => {
      setClientMessages((prev) =>
        prev.map((m) =>
          m.clientId === clientId && m.senderRole !== readerRole && !m.read
            ? { ...m, read: true }
            : m
        )
      );
    },
    []
  );

  const updateClientCompanyProfile: AppContextValue['updateClientCompanyProfile'] = (
    companyId,
    patch
  ) => {
    const existing = clientCompanies.find((c) => c.id === companyId);
    if (!existing) return;

    setClientCompanies((prev) =>
      prev.map((c) => (c.id === companyId ? { ...c, ...patch } : c))
    );

    setPlatformUsers((prev) =>
      prev.map((u) =>
        u.clientId === companyId
          ? {
              ...u,
              name: patch.contactPerson,
              email: patch.email,
              phone: patch.phone,
            }
          : u
      )
    );

    if (currentUser && currentUser.clientId === companyId) {
      setCurrentUser({
        ...currentUser,
        name: patch.contactPerson,
        email: patch.email,
        phone: patch.phone,
      });
    }

    addGlobalEvent({
      userName: currentUser?.name || patch.contactPerson,
      userRole: 'client',
      category: 'security',
      action: 'Mise à jour coordonnées client',
      target: existing.name,
      details: `Contact : ${patch.contactPerson} · ${patch.phone}`,
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: 'Coordonnées mises à jour',
      description: 'Les identifiants fiscaux restent protégés par le cabinet.',
    });
  };

  /* ======================================================
     PHASE 4 TUNISIAN WORKSPACE WORKFLOWS
     ====================================================== */

  const onboardNewClientCompany: AppContextValue['onboardNewClientCompany'] = ({
    company,
    docStatuses,
    clientAccount,
  }) => {
    const companyId = nextId('comp');
    const today = new Date().toISOString().slice(0, 10);

    const loggedAccId =
      currentUser?.role === 'accountant'
        ? currentUser.accountantId ||
          accountants.find((a) => a.email.toLowerCase() === currentUser.email.toLowerCase())?.id ||
          company.assignedAccountantId
        : company.assignedAccountantId;

    const createdCompany: ClientCompany = {
      ...company,
      assignedAccountantId: loggedAccId,
      id: companyId,
      createdAt: today,
    };

    setClientCompanies((prev) => [createdCompany, ...prev]);

    setInvoicingSettings((prev) => [
      {
        ...DEFAULT_INVOICING_SETTINGS_TEMPLATE,
        clientId: companyId,
        logoText: createdCompany.name
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .slice(0, 2)
          .join('')
          .toUpperCase(),
      },
      ...prev,
    ]);

    if (createdCompany.assignedAccountantId) {
      setAccountants((prev) =>
        prev.map((a) =>
          a.id === createdCompany.assignedAccountantId
            ? { ...a, assignedClientIds: [...a.assignedClientIds, companyId] }
            : a
        )
      );
    }

    const newOnboardingDocs: OnboardingDocument[] = ONBOARDING_DOC_TEMPLATES.map((tpl) => {
      const cfg = docStatuses[tpl.docType] || { status: 'a_fournir' as OnboardingDocumentStatus };
      return {
        id: nextId('onb'),
        clientId: companyId,
        docType: tpl.docType,
        label: tpl.label,
        status: cfg.status,
        fileName: cfg.fileName,
        uploadedAt: cfg.fileName ? today : undefined,
      };
    });
    setOnboardingDocs((prev) => [...newOnboardingDocs, ...prev]);

    const newClientFiles: ClientFile[] = newOnboardingDocs
      .filter((d) => Boolean(d.fileName))
      .map((d) => ({
        id: nextId('cf-onb'),
        clientId: companyId,
        folderKey: '01_juridique',
        subCategoryLabel:
          d.docType === 'patente'
            ? 'Patente'
            : d.docType === 'statuts'
            ? 'Statuts'
            : d.docType === 'cin_dirigeant'
            ? 'CIN du dirigeant'
            : d.docType === 'contrat_location'
            ? 'Contrat de location'
            : d.docType === 'extrait_rne'
            ? 'RNE'
            : 'Affiliation CNSS',
        fileName: d.fileName!,
        fileType: 'PDF',
        fileSize: '280 Ko',
        uploadDate: today,
        uploadedBy: currentUser?.name || 'Admin',
        uploadedByRole: currentUser?.role || 'admin',
        status: d.status === 'valide' ? 'validated' : 'needs_review',
        clientVisible: true,
        history: [{ date: formatNowTimestamp(), actor: 'Onboarding', action: 'Pièce jointe à la création' }],
      }));
    if (newClientFiles.length > 0) {
      setClientFiles((prev) => [...newClientFiles, ...prev]);
      setDocuments((prev) => [
        ...newClientFiles.map(
          (cf): ManagedDocument => ({
            id: `doc-${cf.id}`,
            fileName: cf.fileName,
            fileType: cf.fileType,
            fileSize: cf.fileSize,
            category: 'tax_documents',
            client: createdCompany.name,
            clientId: companyId,
            uploadedByUserId: currentUser?.id,
            uploadedByRole: cf.uploadedByRole,
            uploadDate: today,
            status: cf.status,
            clientVisible: true,
            summary: `Dossier juridique (${cf.subCategoryLabel})`,
          })
        ),
        ...prev,
      ]);
    }

    const newClientUser: PlatformUser = {
      id: nextId('usr'),
      name: clientAccount.name.trim(),
      email: clientAccount.email.trim().toLowerCase(),
      phone: clientAccount.phone.trim(),
      role: 'client',
      status: 'active',
      createdAt: today,
      lastLogin: 'Jamais connecté',
      clientId: companyId,
      companyName: createdCompany.name,
      password: clientAccount.password || 'comptaflow2026',
    };
    setPlatformUsers((prev) => [newClientUser, ...prev]);

    const initialPeriod: AccountingPeriod = {
      id: `per-${companyId}-2026-12`,
      clientId: companyId,
      year: 2026,
      month: 12,
      monthLabel: 'Décembre 2026',
      workflowStage: 1,
      declarationStatus: 'non_demarree',
      paymentStatus: 'non_du',
      updatedAt: today,
      updatedBy: currentUser?.name || 'Admin',
    };
    setAccountingPeriods((prev) => [initialPeriod, ...prev]);

    addGlobalEvent({
      userName: currentUser?.name || 'Admin',
      userRole: 'admin',
      category: 'security',
      action: 'Onboarding entreprise complété',
      target: `${createdCompany.name} (${createdCompany.matriculeFiscal})`,
      details: `Compte client créé (${newClientUser.email}) · Dossier initialisé`,
      severity: 'info',
    });

    addToast({
      type: 'success',
      title: `Entreprise ${createdCompany.name} créée`,
      description: `Compte client (${newClientUser.email}) et dossier comptable prêts.`,
    });

    return createdCompany;
  };

  const updateOnboardingDocStatus: AppContextValue['updateOnboardingDocStatus'] = (
    docId,
    status,
    fileName
  ) => {
    const target = onboardingDocs.find((d) => d.id === docId);
    if (!target) return;
    const today = new Date().toISOString().slice(0, 10);
    const company = clientCompanies.find((c) => c.id === target.clientId);

    const subLabel =
      target.docType === 'patente'
        ? 'Patente'
        : target.docType === 'statuts'
        ? 'Statuts'
        : target.docType === 'cin_dirigeant'
        ? 'CIN du dirigeant'
        : target.docType === 'contrat_location'
        ? 'Contrat de location'
        : target.docType === 'extrait_rne'
        ? 'RNE'
        : 'Affiliation CNSS';

    setOnboardingDocs((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              status,
              fileName: fileName || d.fileName,
              uploadedAt: fileName ? today : d.uploadedAt,
              verifiedBy: status === 'valide' ? currentUser?.name || 'Sarah Ben Ali' : d.verifiedBy,
            }
          : d
      )
    );

    const mappedStatus: DocumentStatus =
      status === 'valide' ? 'validated' : status === 'a_fournir' ? 'pending' : 'needs_review';

    if (fileName && fileName !== target.fileName) {
      const cfId = nextId('cf-jur');
      const newFile: ClientFile = {
        id: cfId,
        clientId: target.clientId,
        folderKey: '01_juridique',
        subCategoryLabel: subLabel,
        fileName,
        fileType: fileName.toLowerCase().endsWith('.png')
          ? 'PNG'
          : fileName.toLowerCase().endsWith('.jpg') || fileName.toLowerCase().endsWith('.jpeg')
          ? 'JPG'
          : 'PDF',
        fileSize: '340 Ko',
        uploadDate: today,
        uploadedBy: currentUser?.name || 'Client',
        uploadedByRole: currentUser?.role || 'client',
        status: mappedStatus,
        clientVisible: true,
        history: [
          {
            date: formatNowTimestamp(),
            actor: currentUser?.name || 'Client',
            action: `Dépôt pièce juridique (${target.label})`,
          },
        ],
      };
      setClientFiles((prev) => [newFile, ...prev]);

      if (company) {
        setDocuments((prev) => [
          {
            id: `doc-${cfId}`,
            fileName: newFile.fileName,
            fileType: newFile.fileType,
            fileSize: newFile.fileSize,
            category: 'tax_documents',
            client: company.name,
            clientId: company.id,
            uploadedByUserId: currentUser?.id,
            uploadedByRole: newFile.uploadedByRole,
            uploadDate: today,
            status: mappedStatus,
            clientVisible: true,
            summary: `Dossier juridique (${subLabel})`,
          },
          ...prev,
        ]);
      }
    } else if (target.fileName) {
      setClientFiles((prev) =>
        prev.map((cf) =>
          cf.clientId === target.clientId &&
          cf.folderKey === '01_juridique' &&
          (cf.fileName === target.fileName || cf.subCategoryLabel === subLabel)
            ? {
                ...cf,
                status: mappedStatus,
                history: [
                  ...cf.history,
                  {
                    date: formatNowTimestamp(),
                    actor: currentUser?.name || 'Sarah Ben Ali',
                    action: `Statut dossier juridique → ${status}`,
                  },
                ],
              }
            : cf
        )
      );
    }

    if (company) {
      addGlobalEvent({
        userName: currentUser?.name || company.contactPerson,
        userRole: currentUser?.role || 'client',
        category: status === 'valide' ? 'validation' : 'upload',
        action: `Dossier juridique : ${subLabel}`,
        target: `${company.name}${fileName ? ` · ${fileName}` : ''}`,
        details: `Statut → ${status}`,
        severity: 'info',
      });
    }

    addToast({
      type: 'success',
      title: 'Checklist juridique mise à jour',
      description: `${target.label} → ${status.replace('_', ' ')}`,
    });
  };

  const createClientFolder: AppContextValue['createClientFolder'] = ({
    clientId,
    parentFolderKey,
    name,
  }) => {
    if (!name.trim()) return;
    const folder: ClientFolder = {
      id: nextId('fld'),
      clientId,
      parentFolderKey,
      name: name.trim(),
      isCustom: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setClientFolders((prev) => [...prev, folder]);
    addToast({
      type: 'success',
      title: 'Dossier créé',
      description: folder.name,
    });
  };

  const uploadClientFile: AppContextValue['uploadClientFile'] = (payload) => {
    const today = new Date().toISOString().slice(0, 10);
    const company = clientCompanies.find((c) => c.id === payload.clientId);
    const actor = currentUser?.name || 'Sarah Ben Ali';
    const role = currentUser?.role || 'accountant';

    const created: ClientFile = {
      id: nextId('cf'),
      clientId: payload.clientId,
      folderKey: payload.folderKey,
      customFolderId: payload.customFolderId,
      subCategoryLabel: payload.subCategoryLabel,
      monthlyCategory: payload.monthlyCategory,
      year: payload.year,
      month: payload.month,
      fileName: payload.fileName,
      fileType: payload.fileType,
      fileSize: payload.fileSize,
      uploadDate: today,
      uploadedBy: actor,
      uploadedByRole: role,
      status: role === 'client' ? 'processing' : 'validated',
      amountTnd: payload.amountTnd,
      clientVisible: payload.clientVisible ?? true,
      history: [
        {
          date: formatNowTimestamp(),
          actor,
          action:
            role === 'client'
              ? `Déposé via Portail Client (${payload.subCategoryLabel})`
              : `Classé par le comptable (${payload.subCategoryLabel})`,
        },
      ],
    };

    setClientFiles((prev) => [created, ...prev]);

    // Mirror into ManagedDocument vault so existing Documents & Client Documents stay 100% synced
    if (company) {
      const mirroredCategory: DocumentCategory =
        payload.monthlyCategory === 'releves_bancaires'
          ? 'bank_statements'
          : payload.folderKey === '04_declarations_fiscales' ||
            payload.folderKey === '03_retenues_source' ||
            payload.monthlyCategory === 'retenues_source'
          ? 'tax_documents'
          : payload.monthlyCategory === 'pieces_justificatives'
          ? 'supporting_documents'
          : 'invoices';

      const mirrored: ManagedDocument = {
        id: `doc-${created.id}`,
        fileName: created.fileName,
        fileType: created.fileType,
        fileSize: created.fileSize,
        category: mirroredCategory,
        client: company.name,
        clientId: company.id,
        uploadedByUserId: currentUser?.id,
        uploadedByRole: role,
        uploadDate: today,
        status: created.status,
        amountTnd: created.amountTnd,
        clientVisible: created.clientVisible,
        summary: `${payload.subCategoryLabel}${
          payload.month && payload.year
            ? ` · ${MONTHS_FR[payload.month - 1]} ${payload.year}`
            : ''
        }`,
      };
      setDocuments((prev) => [mirrored, ...prev]);

      // Advance monthly period stage automatically from 1 -> 2 when client submits a monthly doc
      if (payload.year && payload.month && role === 'client') {
        setAccountingPeriods((prev) => {
          const exists = prev.find(
            (p) =>
              p.clientId === company.id && p.year === payload.year && p.month === payload.month
          );
          if (exists) {
            return prev.map((p) =>
              p.id === exists.id && p.workflowStage < 2
                ? { ...p, workflowStage: 2, updatedAt: today, updatedBy: actor }
                : p
            );
          }
          return [
            {
              id: `per-${company.id}-${payload.year}-${payload.month}`,
              clientId: company.id,
              year: payload.year!,
              month: payload.month!,
              monthLabel: `${MONTHS_FR[payload.month! - 1]} ${payload.year}`,
              workflowStage: 2,
              declarationStatus: 'non_demarree',
              paymentStatus: 'non_du',
              updatedAt: today,
              updatedBy: actor,
            },
            ...prev,
          ];
        });
      }

      logActivity({
        actorType: 'user',
        actorName: actor,
        agentId: 'document',
        action: `Dépôt pièce GED (${payload.subCategoryLabel})`,
        relatedDocument: created.fileName,
        client: company.name,
        result: `${payload.month && payload.year ? `${MONTHS_FR[payload.month - 1]} ${payload.year}` : payload.folderKey}`,
        approvalStatus: created.status === 'validated' ? 'approved' : 'auto_logged',
      });

      addGlobalEvent({
        userName: actor,
        userRole: role,
        category: 'upload',
        action: `Dépôt dossier ${payload.subCategoryLabel}`,
        target: created.fileName,
        details: `${company.name}${
          payload.month && payload.year
            ? ` · ${MONTHS_FR[payload.month - 1]} ${payload.year}`
            : ''
        }`,
        severity: 'info',
      });
    }

    addToast({
      type: 'success',
      title: 'Document ajouté au dossier',
      description: `${created.fileName} (${payload.subCategoryLabel})`,
    });

    return created;
  };

  const renameClientFile: AppContextValue['renameClientFile'] = (fileId, newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setClientFiles((prev) =>
      prev.map((f) =>
        f.id === fileId
          ? {
              ...f,
              fileName: trimmed,
              history: [
                ...f.history,
                {
                  date: formatNowTimestamp(),
                  actor: currentUser?.name || 'Sarah Ben Ali',
                  action: `Renommé en ${trimmed}`,
                },
              ],
            }
          : f
      )
    );
    setDocuments((prev) =>
      prev.map((d) => (d.id === `doc-${fileId}` ? { ...d, fileName: trimmed } : d))
    );
    addToast({ type: 'info', title: 'Document renommé', description: trimmed });
  };

  const deleteClientFile: AppContextValue['deleteClientFile'] = (fileId) => {
    const target = clientFiles.find((f) => f.id === fileId);
    setClientFiles((prev) => prev.filter((f) => f.id !== fileId));
    setDocuments((prev) => prev.filter((d) => d.id !== `doc-${fileId}`));
    if (target) {
      addToast({ type: 'warning', title: 'Document supprimé', description: target.fileName });
    }
  };

  const verifyClientFile: AppContextValue['verifyClientFile'] = (fileId, nextStatus) => {
    const actor = currentUser?.name || 'Sarah Ben Ali';
    const targetFile = clientFiles.find((f) => f.id === fileId);
    setClientFiles((prev) =>
      prev.map((f) =>
        f.id === fileId
          ? {
              ...f,
              status: nextStatus,
              history: [
                ...f.history,
                {
                  date: formatNowTimestamp(),
                  actor,
                  action:
                    nextStatus === 'validated'
                      ? 'Vérifié et validé par le comptable'
                      : `Statut modifié (${nextStatus})`,
                },
              ],
            }
          : f
      )
    );
    setDocuments((prev) =>
      prev.map((d) => (d.id === `doc-${fileId}` ? { ...d, status: nextStatus } : d))
    );

    if (targetFile && nextStatus === 'validated') {
      setMissingDocRequests((prev) =>
        prev.map((m) =>
          m.uploadedDocumentId === `doc-${fileId}` ||
          (m.clientId === targetFile.clientId &&
            m.uploadedFileName === targetFile.fileName &&
            m.status === 'uploaded')
            ? { ...m, status: 'verified' }
            : m
        )
      );
      if (targetFile.folderKey === '01_juridique') {
        setOnboardingDocs((prev) =>
          prev.map((od) =>
            od.clientId === targetFile.clientId && od.fileName === targetFile.fileName
              ? { ...od, status: 'valide', verifiedBy: actor }
              : od
          )
        );
      }
      const company = clientCompanies.find((c) => c.id === targetFile.clientId);
      if (company) {
        logActivity({
          actorType: 'user',
          actorName: actor,
          action: `Document validé (${targetFile.subCategoryLabel})`,
          relatedDocument: targetFile.fileName,
          client: company.name,
          result: 'Pièce vérifiée et conforme',
          approvalStatus: 'approved',
        });
      }
    }

    addToast({
      type: nextStatus === 'validated' ? 'success' : 'info',
      title: nextStatus === 'validated' ? 'Document validé' : 'Statut mis à jour',
    });
  };

  const updateAccountingPeriod: AppContextValue['updateAccountingPeriod'] = ({
    clientId,
    year,
    month,
    workflowStage,
    declarationStatus,
    paymentStatus,
  }) => {
    const today = new Date().toISOString().slice(0, 10);
    const actor = currentUser?.name || 'Sarah Ben Ali';
    const company = clientCompanies.find((c) => c.id === clientId);

    setAccountingPeriods((prev) => {
      const existing = prev.find(
        (p) => p.clientId === clientId && p.year === year && p.month === month
      );
      if (existing) {
        return prev.map((p) =>
          p.id === existing.id
            ? {
                ...p,
                workflowStage,
                declarationStatus,
                paymentStatus,
                updatedAt: today,
                updatedBy: actor,
              }
            : p
        );
      }
      return [
        {
          id: `per-${clientId}-${year}-${month}`,
          clientId,
          year,
          month,
          monthLabel: `${MONTHS_FR[month - 1]} ${year}`,
          workflowStage,
          declarationStatus,
          paymentStatus,
          updatedAt: today,
          updatedBy: actor,
        },
        ...prev,
      ];
    });

    if (company) {
      logActivity({
        actorType: 'user',
        actorName: actor,
        action: `Workflow mensuel mis à jour (${MONTHS_FR[month - 1]} ${year})`,
        relatedDocument: company.name,
        client: company.name,
        result: `Étape ${workflowStage}/7 · Déclaration : ${declarationStatus}`,
        approvalStatus: 'approved',
      });
      addGlobalEvent({
        userName: actor,
        userRole: currentUser?.role || 'accountant',
        category: 'accountant_action',
        action: `Mise à jour workflow ${MONTHS_FR[month - 1]} ${year}`,
        target: company.name,
        details: `Étape ${workflowStage}/7 · Déclaration : ${declarationStatus}`,
        severity: 'info',
      });
    }

    addToast({
      type: 'success',
      title: `Workflow ${MONTHS_FR[month - 1]} ${year} enregistré`,
      description: 'Le statut est visible dans le Portail Client.',
    });
  };

  const createAccountingTask: AppContextValue['createAccountingTask'] = (payload) => {
    const created: AccountingTask = {
      ...payload,
      id: nextId('TSK'),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setAccountingTasks((prev) => [created, ...prev]);
    addGlobalEvent({
      userName: currentUser?.name || 'Sarah Ben Ali',
      userRole: currentUser?.role || 'accountant',
      category: 'accountant_action',
      action: `Nouvelle tâche fiscale (${created.obligationLabel})`,
      target: `${created.companyName} · ${created.periodLabel}`,
      details: `Échéance : ${created.dueDate}`,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Échéance ajoutée au calendrier',
      description: `${created.obligationLabel} — ${created.companyName}`,
    });
  };

  const updateAccountingTask: AppContextValue['updateAccountingTask'] = (id, patch) => {
    setAccountingTasks((prev) =>
      prev.map((tsk) => (tsk.id === id ? { ...tsk, ...patch } : tsk))
    );
    addToast({
      type: 'success',
      title: 'Tâche mise à jour',
      description: patch.obligationLabel || id,
    });
  };

  const completeAccountingTask: AppContextValue['completeAccountingTask'] = (id) => {
    const target = accountingTasks.find((tsk) => tsk.id === id);
    if (!target) return;
    setAccountingTasks((prev) =>
      prev.map((tsk) => (tsk.id === id ? { ...tsk, status: 'termine' } : tsk))
    );
    addGlobalEvent({
      userName: currentUser?.name || 'Sarah Ben Ali',
      userRole: currentUser?.role || 'accountant',
      category: 'validation',
      action: `Obligation terminée (${target.obligationLabel})`,
      target: `${target.companyName} · ${target.periodLabel}`,
      details: `Clôturée par ${currentUser?.name || 'Sarah Ben Ali'}`,
      severity: 'info',
    });
    addToast({
      type: 'success',
      title: 'Obligation marquée terminée',
      description: `${target.obligationLabel} (${target.companyName})`,
    });
  };

  const deleteAccountingTask: AppContextValue['deleteAccountingTask'] = (id) => {
    const target = accountingTasks.find((tsk) => tsk.id === id);
    if (!target) return;
    setAccountingTasks((prev) => prev.filter((tsk) => tsk.id !== id));
    addToast({
      type: 'warning',
      title: 'Échéance supprimée',
      description: `${target.obligationLabel} (${target.companyName})`,
    });
  };

  /* ======================================================
     PHASE 5 TUNISIAN INVOICING & ACCOUNTANT SYNC
     ====================================================== */

  const getClientInvoicingSettings: AppContextValue['getClientInvoicingSettings'] = (clientId) => {
    return (
      invoicingSettings.find((s) => s.clientId === clientId) || {
        ...DEFAULT_INVOICING_SETTINGS_TEMPLATE,
        clientId,
      }
    );
  };

  const updateClientInvoicingSettings: AppContextValue['updateClientInvoicingSettings'] = (
    clientId,
    patch
  ) => {
    setInvoicingSettings((prev) => {
      const exists = prev.some((s) => s.clientId === clientId);
      if (exists) {
        return prev.map((s) => (s.clientId === clientId ? { ...s, ...patch } : s));
      }
      return [{ ...DEFAULT_INVOICING_SETTINGS_TEMPLATE, clientId, ...patch }, ...prev];
    });
    addToast({
      type: 'success',
      title: 'Paramètres de facturation enregistrés',
      description: 'Les préférences de numérotation, TVA et timbre fiscal ont été mises à jour.',
    });
  };

  const createCommercialCustomer: AppContextValue['createCommercialCustomer'] = (payload) => {
    const created: CommercialCustomer = {
      ...payload,
      id: nextId('cust'),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCommercialCustomers((prev) => [created, ...prev]);
    addToast({ type: 'success', title: 'Client commercial ajouté', description: created.name });
    return created;
  };

  const updateCommercialCustomer: AppContextValue['updateCommercialCustomer'] = (id, patch) => {
    setCommercialCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    addToast({ type: 'success', title: 'Client commercial mis à jour' });
  };

  const createCommercialSupplier: AppContextValue['createCommercialSupplier'] = (payload) => {
    const created: CommercialSupplier = {
      ...payload,
      id: nextId('sup'),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCommercialSuppliers((prev) => [created, ...prev]);
    addToast({ type: 'success', title: 'Fournisseur ajouté', description: created.name });
    return created;
  };

  const updateCommercialSupplier: AppContextValue['updateCommercialSupplier'] = (id, patch) => {
    setCommercialSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    addToast({ type: 'success', title: 'Fournisseur mis à jour' });
  };

  const createCatalogProduct: AppContextValue['createCatalogProduct'] = (payload) => {
    const created: CatalogProduct = {
      ...payload,
      id: nextId('prd'),
    };
    setCatalogProducts((prev) => [created, ...prev]);
    addToast({ type: 'success', title: 'Article / Service ajouté', description: created.name });
    return created;
  };

  const updateCatalogProduct: AppContextValue['updateCatalogProduct'] = (id, patch) => {
    setCatalogProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    addToast({ type: 'success', title: 'Article mis à jour' });
  };

  const syncSalesInvoiceToAccountantGed = (invoice: SalesInvoice): string => {
    const parsedDate = new Date(invoice.issueDate);
    const invYear = Number.isNaN(parsedDate.getTime()) ? 2026 : parsedDate.getFullYear();
    const invMonth = Number.isNaN(parsedDate.getTime()) ? 12 : parsedDate.getMonth() + 1;
    const today = new Date().toISOString().slice(0, 10);
    const actor = currentUser?.name || invoice.companyName;
    const cfId = nextId('cf-sale');
    const fileName = `${invoice.number}_${invoice.customerName.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;

    const cfRecord: ClientFile = {
      id: cfId,
      clientId: invoice.clientId,
      folderKey: '02_comptabilite_mensuelle',
      subCategoryLabel: 'Factures de vente',
      monthlyCategory: 'factures_vente',
      year: invYear,
      month: invMonth,
      fileName,
      fileType: 'PDF',
      fileSize: '185 Ko',
      uploadDate: today,
      uploadedBy: actor,
      uploadedByRole: 'client',
      status: 'received',
      amountTnd: invoice.totalTtc,
      clientVisible: true,
      history: [
        {
          date: formatNowTimestamp(),
          actor,
          action: `Facture de vente émise (${invoice.number} — ${invoice.totalTtc.toFixed(3)} TND)`,
        },
      ],
    };

    const docRecord: ManagedDocument = {
      id: `doc-${cfId}`,
      fileName,
      fileType: 'PDF',
      fileSize: '185 Ko',
      category: 'invoices',
      client: invoice.companyName,
      clientId: invoice.clientId,
      uploadedByUserId: currentUser?.id,
      uploadedByRole: 'client',
      uploadDate: today,
      status: 'received',
      amountTnd: invoice.totalTtc,
      taxId: invoice.customerMatriculeFiscal,
      clientVisible: true,
      summary: `Facture de vente ${invoice.number} · ${invoice.customerName} · ${MONTHS_FR[invMonth - 1]} ${invYear}`,
    };

    setClientFiles((prev) => [cfRecord, ...prev]);
    setDocuments((prev) => [docRecord, ...prev]);

    // Advance monthly accounting period stage 1 -> 2 when a sales invoice is generated
    setAccountingPeriods((prev) => {
      const existing = prev.find(
        (p) => p.clientId === invoice.clientId && p.year === invYear && p.month === invMonth
      );
      if (existing) {
        return prev.map((p) =>
          p.id === existing.id && p.workflowStage < 2
            ? { ...p, workflowStage: 2, updatedAt: today, updatedBy: actor }
            : p
        );
      }
      return [
        {
          id: `per-${invoice.clientId}-${invYear}-${invMonth}`,
          clientId: invoice.clientId,
          year: invYear,
          month: invMonth,
          monthLabel: `${MONTHS_FR[invMonth - 1]} ${invYear}`,
          workflowStage: 2,
          declarationStatus: 'non_demarree',
          paymentStatus: 'non_du',
          updatedAt: today,
          updatedBy: actor,
        },
        ...prev,
      ];
    });

    logActivity({
      actorType: 'user',
      actorName: actor,
      agentId: 'document',
      action: `Facture de vente générée (${invoice.number})`,
      relatedDocument: fileName,
      client: invoice.companyName,
      result: `${invoice.totalTtc.toFixed(3)} TND classés dans ${MONTHS_FR[invMonth - 1]} ${invYear}`,
      approvalStatus: 'auto_logged',
    });

    addGlobalEvent({
      userName: actor,
      userRole: 'client',
      category: 'upload',
      action: `Émission facture vente (${invoice.number})`,
      target: `${invoice.companyName} → ${invoice.customerName}`,
      details: `${invoice.totalTtc.toFixed(3)} TND TTC · Synchronisée GED Comptable`,
      severity: 'info',
    });

    setNotifications((prev) => [
      {
        id: nextId('notif'),
        title: `Facture vente émise : ${invoice.number}`,
        description: `${invoice.companyName} — ${invoice.totalTtc.toFixed(3)} TND classée en Factures de vente.`,
        time: 'À l’instant',
        read: false,
        route: '/client-files',
        severity: 'info',
        clientId: invoice.clientId,
      },
      ...prev,
    ]);

    return cfId;
  };

  const createSalesInvoice: AppContextValue['createSalesInvoice'] = (payload) => {
    const company = clientCompanies.find((c) => c.id === payload.clientId);
    const settings = getClientInvoicingSettings(payload.clientId);
    const invYear = new Date(payload.issueDate).getFullYear() || 2026;
    const invNumber =
      payload.number?.trim() || formatInvoiceSeq(settings.invoicePrefix, settings.nextInvoiceSeq, invYear);

    const totals = computeDocumentTotals(payload.items, payload.timbreFiscal);
    const paid = roundTnd(Math.min(totals.totalTtc, Math.max(0, payload.amountPaid || 0)));
    const remaining = roundTnd(Math.max(0, totals.totalTtc - paid));
    const resolvedStatus: InvoiceStatus =
      payload.status === 'draft'
        ? 'draft'
        : remaining <= 0.001
        ? 'paid'
        : paid > 0
        ? 'partially_paid'
        : payload.status;

    const created: SalesInvoice = {
      id: nextId('inv'),
      clientId: payload.clientId,
      companyName: company?.name || currentUser?.companyName || 'Entreprise',
      number: invNumber,
      status: resolvedStatus,
      issueDate: payload.issueDate,
      dueDate: payload.dueDate,
      paymentTerms: payload.paymentTerms,
      reference: payload.reference,
      customerId: payload.customerId,
      customerName: payload.customerName,
      customerAddress: payload.customerAddress,
      customerMatriculeFiscal: payload.customerMatriculeFiscal,
      customerPhone: payload.customerPhone,
      customerEmail: payload.customerEmail,
      items: payload.items,
      totalHt: totals.totalHt,
      totalTva: totals.totalTva,
      timbreFiscal: totals.timbreFiscal,
      totalTtc: totals.totalTtc,
      amountPaid: paid,
      remainingBalance: remaining,
      linkedQuoteId: payload.linkedQuoteId,
      linkedDeliveryNoteId: payload.linkedDeliveryNoteId,
      accountantReviewed: false,
      notes: payload.notes,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    if (created.status !== 'draft') {
      created.linkedClientFileId = syncSalesInvoiceToAccountantGed(created);
    }

    setSalesInvoices((prev) => [created, ...prev]);
    updateClientInvoicingSettings(payload.clientId, {
      nextInvoiceSeq: settings.nextInvoiceSeq + 1,
    });

    addToast({
      type: 'success',
      title: created.status === 'draft' ? `Brouillon ${created.number} enregistré` : `Facture ${created.number} émise`,
      description:
        created.status === 'draft'
          ? 'Vous pourrez la finaliser avant transmission au comptable.'
          : 'Classée automatiquement dans votre dossier GED Factures de vente.',
    });

    return created;
  };

  const updateSalesInvoice: AppContextValue['updateSalesInvoice'] = (id, patch) => {
    const existing = salesInvoices.find((inv) => inv.id === id);
    if (!existing) return;

    const nextItems = patch.items || existing.items;
    const nextTimbre =
      patch.timbreFiscal !== undefined ? patch.timbreFiscal : existing.timbreFiscal;
    const totals = computeDocumentTotals(nextItems, nextTimbre);
    const nextPaid = roundTnd(
      Math.min(totals.totalTtc, Math.max(0, patch.amountPaid ?? existing.amountPaid))
    );
    const nextRemaining = roundTnd(Math.max(0, totals.totalTtc - nextPaid));
    const requestedStatus = patch.status || existing.status;
    const finalStatus: InvoiceStatus =
      requestedStatus === 'draft'
        ? 'draft'
        : requestedStatus === 'cancelled'
        ? 'cancelled'
        : nextRemaining <= 0.001
        ? 'paid'
        : nextPaid > 0
        ? 'partially_paid'
        : requestedStatus;

    const updated: SalesInvoice = {
      ...existing,
      ...patch,
      items: nextItems,
      totalHt: totals.totalHt,
      totalTva: totals.totalTva,
      timbreFiscal: totals.timbreFiscal,
      totalTtc: totals.totalTtc,
      amountPaid: nextPaid,
      remainingBalance: nextRemaining,
      status: finalStatus,
    };

    if (updated.status !== 'draft' && !updated.linkedClientFileId) {
      updated.linkedClientFileId = syncSalesInvoiceToAccountantGed(updated);
    } else if (updated.linkedClientFileId) {
      setClientFiles((prev) =>
        prev.map((cf) =>
          cf.id === updated.linkedClientFileId
            ? { ...cf, amountTnd: updated.totalTtc }
            : cf
        )
      );
    }

    setSalesInvoices((prev) => prev.map((inv) => (inv.id === id ? updated : inv)));
    addToast({ type: 'success', title: `Facture ${updated.number} mise à jour` });
  };

  const markInvoiceReviewedByAccountant: AppContextValue['markInvoiceReviewedByAccountant'] = (
    invoiceId,
    note
  ) => {
    const target = salesInvoices.find((inv) => inv.id === invoiceId);
    if (!target) return;
    setSalesInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, accountantReviewed: true, accountantNote: note || inv.accountantNote }
          : inv
      )
    );
    if (target.linkedClientFileId) {
      verifyClientFile(target.linkedClientFileId, 'validated');
    } else {
      addToast({ type: 'success', title: `Facture ${target.number} vérifiée par le comptable` });
    }
  };

  const recordInvoicePayment: AppContextValue['recordInvoicePayment'] = (payload) => {
    const inv = salesInvoices.find((i) => i.id === payload.invoiceId);
    if (!inv || payload.amountTnd <= 0) return null;

    const payAmount = roundTnd(Math.min(inv.remainingBalance || inv.totalTtc, payload.amountTnd));
    const payment: InvoicePayment = {
      id: nextId('pay'),
      clientId: payload.clientId,
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      customerName: inv.customerName,
      date: payload.date,
      amountTnd: payAmount,
      method: payload.method,
      reference: payload.reference.trim() || `REG-${inv.number}`,
      notes: payload.notes,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const nextPaid = roundTnd(inv.amountPaid + payAmount);
    const nextRemaining = roundTnd(Math.max(0, inv.totalTtc - nextPaid));
    const nextStatus: InvoiceStatus = nextRemaining <= 0.001 ? 'paid' : 'partially_paid';

    setInvoicePayments((prev) => [payment, ...prev]);
    updateSalesInvoice(inv.id, {
      amountPaid: nextPaid,
      remainingBalance: nextRemaining,
      status: nextStatus,
    });

    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || inv.companyName,
      action: `Encaissement enregistré (${inv.number})`,
      relatedDocument: inv.number,
      client: inv.companyName,
      result: `${payAmount.toFixed(3)} TND (${payload.method}) — ${nextStatus === 'paid' ? 'Soldée' : 'Partiel'}`,
      approvalStatus: 'auto_logged',
    });

    return payment;
  };

  const createSalesQuote: AppContextValue['createSalesQuote'] = (payload) => {
    const settings = getClientInvoicingSettings(payload.clientId);
    const totals = computeDocumentTotals(payload.items, payload.timbreFiscal);
    const qYear = new Date(payload.issueDate).getFullYear() || 2026;
    const created: SalesQuote = {
      id: nextId('qt'),
      clientId: payload.clientId,
      number: formatInvoiceSeq(settings.quotePrefix, settings.nextQuoteSeq, qYear),
      status: 'sent',
      issueDate: payload.issueDate,
      validUntil: payload.validUntil,
      customerId: payload.customerId,
      customerName: payload.customerName,
      customerAddress: payload.customerAddress,
      customerMatriculeFiscal: payload.customerMatriculeFiscal,
      items: payload.items,
      totalHt: totals.totalHt,
      totalTva: totals.totalTva,
      timbreFiscal: totals.timbreFiscal,
      totalTtc: totals.totalTtc,
      notes: payload.notes,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setSalesQuotes((prev) => [created, ...prev]);
    updateClientInvoicingSettings(payload.clientId, {
      nextQuoteSeq: settings.nextQuoteSeq + 1,
    });
    addToast({ type: 'success', title: `Devis ${created.number} créé` });
    return created;
  };

  const createDeliveryNote: AppContextValue['createDeliveryNote'] = (payload) => {
    const settings = getClientInvoicingSettings(payload.clientId);
    const totals = computeDocumentTotals(payload.items, 0);
    const dYear = new Date(payload.issueDate).getFullYear() || 2026;
    const created: DeliveryNote = {
      id: nextId('bl'),
      clientId: payload.clientId,
      number: formatInvoiceSeq(settings.deliveryPrefix, settings.nextDeliverySeq, dYear),
      status: 'delivered',
      issueDate: payload.issueDate,
      deliveryAddress: payload.deliveryAddress,
      customerId: payload.customerId,
      customerName: payload.customerName,
      customerMatriculeFiscal: payload.customerMatriculeFiscal,
      items: payload.items,
      totalHt: totals.totalHt,
      totalTva: totals.totalTva,
      totalTtc: totals.totalTtc,
      notes: payload.notes,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setDeliveryNotes((prev) => [created, ...prev]);
    updateClientInvoicingSettings(payload.clientId, {
      nextDeliverySeq: settings.nextDeliverySeq + 1,
    });
    addToast({ type: 'success', title: `Bon de livraison ${created.number} créé` });
    return created;
  };

  const convertQuoteToDeliveryNote: AppContextValue['convertQuoteToDeliveryNote'] = (quoteId) => {
    const quote = salesQuotes.find((q) => q.id === quoteId);
    if (!quote) return null;
    const bl = createDeliveryNote({
      clientId: quote.clientId,
      issueDate: new Date().toISOString().slice(0, 10),
      deliveryAddress: quote.customerAddress,
      customerId: quote.customerId,
      customerName: quote.customerName,
      customerMatriculeFiscal: quote.customerMatriculeFiscal,
      items: quote.items,
      notes: `Converti depuis devis ${quote.number}`,
    });
    setDeliveryNotes((prev) =>
      prev.map((d) => (d.id === bl.id ? { ...d, linkedQuoteId: quote.id } : d))
    );
    setSalesQuotes((prev) =>
      prev.map((q) =>
        q.id === quote.id ? { ...q, status: 'converted', convertedToDeliveryNoteId: bl.id } : q
      )
    );
    return bl;
  };

  const convertQuoteToInvoice: AppContextValue['convertQuoteToInvoice'] = (quoteId) => {
    const quote = salesQuotes.find((q) => q.id === quoteId);
    if (!quote) return null;
    const settings = getClientInvoicingSettings(quote.clientId);
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const inv = createSalesInvoice({
      clientId: quote.clientId,
      status: 'sent',
      issueDate: today,
      dueDate: due,
      paymentTerms: settings.defaultPaymentTerms,
      reference: quote.number,
      customerId: quote.customerId,
      customerName: quote.customerName,
      customerAddress: quote.customerAddress,
      customerMatriculeFiscal: quote.customerMatriculeFiscal,
      items: quote.items,
      timbreFiscal: settings.defaultTimbreFiscal,
      linkedQuoteId: quote.id,
      notes: quote.notes,
    });
    setSalesQuotes((prev) =>
      prev.map((q) =>
        q.id === quote.id ? { ...q, status: 'converted', convertedToInvoiceId: inv.id } : q
      )
    );
    return inv;
  };

  const convertDeliveryNoteToInvoice: AppContextValue['convertDeliveryNoteToInvoice'] = (
    deliveryNoteId
  ) => {
    const bl = deliveryNotes.find((d) => d.id === deliveryNoteId);
    if (!bl) return null;
    const settings = getClientInvoicingSettings(bl.clientId);
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const inv = createSalesInvoice({
      clientId: bl.clientId,
      status: 'sent',
      issueDate: today,
      dueDate: due,
      paymentTerms: settings.defaultPaymentTerms,
      reference: bl.number,
      customerId: bl.customerId,
      customerName: bl.customerName,
      customerAddress: bl.deliveryAddress,
      customerMatriculeFiscal: bl.customerMatriculeFiscal,
      items: bl.items,
      timbreFiscal: settings.defaultTimbreFiscal,
      linkedQuoteId: bl.linkedQuoteId,
      linkedDeliveryNoteId: bl.id,
      notes: bl.notes,
    });
    setDeliveryNotes((prev) =>
      prev.map((d) =>
        d.id === bl.id ? { ...d, status: 'invoiced', convertedToInvoiceId: inv.id } : d
      )
    );
    return inv;
  };

  const createCreditNote: AppContextValue['createCreditNote'] = (payload) => {
    const linked = salesInvoices.find((i) => i.id === payload.linkedInvoiceId);
    if (!linked) return null;
    const settings = getClientInvoicingSettings(payload.clientId);
    const totals = computeDocumentTotals(payload.items, payload.timbreFiscal);
    const cYear = new Date(payload.issueDate).getFullYear() || 2026;
    const created: CreditNote = {
      id: nextId('cn'),
      clientId: payload.clientId,
      number: formatInvoiceSeq(settings.creditPrefix, settings.nextCreditSeq, cYear),
      status: 'issued',
      issueDate: payload.issueDate,
      linkedInvoiceId: linked.id,
      linkedInvoiceNumber: linked.number,
      customerId: linked.customerId,
      customerName: linked.customerName,
      customerMatriculeFiscal: linked.customerMatriculeFiscal,
      reason: payload.reason.trim(),
      items: payload.items,
      totalHt: totals.totalHt,
      totalTva: totals.totalTva,
      timbreFiscal: totals.timbreFiscal,
      totalTtc: totals.totalTtc,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCreditNotes((prev) => [created, ...prev]);
    updateClientInvoicingSettings(payload.clientId, {
      nextCreditSeq: settings.nextCreditSeq + 1,
    });
    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || linked.companyName,
      action: `Avoir émis (${created.number} sur ${linked.number})`,
      relatedDocument: created.number,
      client: linked.companyName,
      result: `${created.totalTtc.toFixed(3)} TND — ${created.reason}`,
      approvalStatus: 'auto_logged',
    });
    addToast({
      type: 'success',
      title: `Avoir ${created.number} créé`,
      description: `Lié à la facture ${linked.number}`,
    });
    return created;
  };

  const value: AppContextValue = {
    language,
    setLanguage,
    t: TRANSLATIONS[language],
    isRTL,
    currentUser,
    isAuthenticated,
    loginAsRole,
    loginWithEmail,
    logout,
    analyzedFiles,
    setAnalyzedFiles,
    transactions,
    setTransactions,
    anomalies,
    setAnomalies,
    documents,
    setDocuments,
    clientRequests,
    setClientRequests,
    validations,
    activityLogs,
    notifications,
    kpis,
    addToast,
    toasts,
    dismissToast,
    logActivity,
    handleValidationDecision,
    handleReconciliationAction,
    updateAnomalyStatus,
    markAllNotificationsRead,
    markNotificationRead,
    autoThreshold,
    setAutoThreshold,
    requireValidationForAll,
    setRequireValidationForAll,
    platformUsers,
    createPlatformUser,
    updatePlatformUser,
    toggleUserStatus,
    accountants,
    createAccountant,
    updateAccountant,
    assignClientsToAccountant,
    clientCompanies,
    createClientCompany,
    updateClientCompany,
    rolePermissions,
    toggleRolePermission,
    resetRolePermissions,
    globalEvents,
    addGlobalEvent,
    systemSettings,
    updateSystemSettings,
    missingDocRequests,
    clientMessages,
    submitClientRequest,
    requestMissingDocumentFromClient,
    uploadMissingDocument,
    uploadClientDocument,
    sendClientMessage,
    markClientMessagesRead,
    updateClientCompanyProfile,
    updateMyProfile,
    changePassword,
    resetUserPasswordSimulation,
    onboardingDocs,
    onboardNewClientCompany,
    updateOnboardingDocStatus,
    clientFolders,
    createClientFolder,
    clientFiles,
    uploadClientFile,
    renameClientFile,
    deleteClientFile,
    verifyClientFile,
    accountingPeriods,
    updateAccountingPeriod,
    accountingTasks,
    createAccountingTask,
    updateAccountingTask,
    completeAccountingTask,
    deleteAccountingTask,
    commercialCustomers,
    commercialSuppliers,
    catalogProducts,
    salesInvoices,
    salesQuotes,
    deliveryNotes,
    creditNotes,
    invoicePayments,
    invoicingSettings,
    getClientInvoicingSettings,
    updateClientInvoicingSettings,
    createCommercialCustomer,
    updateCommercialCustomer,
    createCommercialSupplier,
    updateCommercialSupplier,
    createCatalogProduct,
    updateCatalogProduct,
    createSalesInvoice,
    updateSalesInvoice,
    markInvoiceReviewedByAccountant,
    recordInvoicePayment,
    createSalesQuote,
    convertQuoteToDeliveryNote,
    convertQuoteToInvoice,
    createDeliveryNote,
    convertDeliveryNoteToInvoice,
    createCreditNote,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
