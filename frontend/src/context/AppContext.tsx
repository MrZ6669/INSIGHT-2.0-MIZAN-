import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { applyDomLanguage } from '../i18n/dom';
import { api, ApiError, form } from '../api';
import {
  DEFAULT_INVOICING_SETTINGS_TEMPLATE,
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
} from '../data/constants';
import { computeDocumentTotals, formatInvoiceSeq, roundTnd } from '../utils/invoicing';
import { generatePassword } from '../utils/validation';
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
  return null; // the server is the only source of truth
}

export interface MonthlyPoint { month: string; period: string; income: number; expenses: number; reconciledRate: number }
export interface ActivityPoint { month: string; period: string; documents: number; validations: number; volumeTnd: number }
export interface RadarItem { clientId: string; companyName: string; key: string; label: string; period: string | null; due: string; daysLeft: number; readiness: number; risk: 'critical' | 'high' | 'medium' | 'low' | 'done'; missing: string[]; stage: number; reason: string; toConfirm: boolean }
export interface CashPoint { month: string; inflow: number; outflow: number; net: number; low?: number; high?: number }
export interface Cashflow { clientId: string; history: CashPoint[]; forecast: CashPoint[]; overdueReceivables: number; alert: string; method: string; basis?: string[] }
export interface LegalPoint { key: string; title: string; text: string; article: string; explanation: string; status: string; rule: string; where: string; route: string; alertsOpen: number; alertsTotal: number; clientsReady?: number; clientsTotal?: number;
  items?: { id: string; fileId: string; clientId: string; client: string; code: string; label: string; status: string; amount: number | null; date: string; document: string; action: string; riskLevel: string }[];
  clients?: { clientId: string; client: string; ok: boolean; detail: string }[] }
export interface ServerObligation { key: string; label?: string; due: string; frequency?: string; clientId: string; companyName: string; [k: string]: unknown }

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDictionary;
  isRTL: boolean;
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  loginAsRole: (role: UserRole) => AuthUser | null;
  loginWithEmail: (username: string, fallbackRole?: UserRole, password?: string) => Promise<AuthUser | null>;
  monthlyFinancial: MonthlyPoint[];
  platformActivity: ActivityPoint[];
  obligations: ServerObligation[];
  deadlineRadar: RadarItem[];
  cashflow: Record<string, Cashflow>;
  legalPoints: LegalPoint[];
  authChecked: boolean;
  loaded: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
  updateMyProfile: (patch: { name: string; email: string; phone: string; jobTitle?: string; avatarColor?: string }) => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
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
    action: 'confirm' | 'reject' | 'review' | 'reopen'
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
    realFiles?: File[];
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
    file: { fileName: string; fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV'; fileSize: string; realFile?: File }
  ) => void;
  uploadClientDocument: (payload: {
    fileName: string;
    fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV';
    fileSize: string;
    category: DocumentCategory;
    summary?: string;
    realFile?: File;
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
    realFile?: File;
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
  const [requireValidationForAll] = useState<boolean>(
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
    applyDomLanguage(language); // translate the French written in the pages (i18n/dom.ts)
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



  const handleReconciliationAction = (
    txId: string,
    action: 'confirm' | 'reject' | 'review' | 'reopen'
  ) => {
    const target = transactions.find((tx) => tx.id === txId);
    if (!target) return;
    if (action === 'reopen') {
      // Undo the decision: the server matches the line again on the next snapshot.
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === txId ? { ...tx, reviewed: false, decision: undefined, decidedAt: undefined } : tx))
      );
      addToast({ type: 'info', title: 'Décision annulée', description: target.description });
      return;
    }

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
            decision: 'confirmed',
            decidedAt: new Date().toISOString(),
          };
        }
        if (action === 'reject') {
          return {
            ...tx,
            status: 'unmatched',
            relatedInvoiceNumber: undefined,
            relatedInvoiceId: undefined,
            matchingConfidence: 0,
            reviewed: true,
            decision: 'rejected',
            decidedAt: new Date().toISOString(),
          };
        }
        return { ...tx, reviewed: true, decision: 'reviewed', decidedAt: new Date().toISOString() };
      })
    );

    const agentName: AgentId = 'reconciliation';
    logActivity({
      actorType: 'user',
      actorName: '',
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







  // Baseline dashboard numbers from specification: 248 docs, 186 reconciled, 12 anomalies, 8 validations
  // Plus live deltas from user interactions!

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





























  /* ======================================================
     PHASE 3 SHARED WORKFLOWS (CLIENT <-> ACCOUNTANT <-> ADMIN)
     ====================================================== */













  /* ======================================================
     PHASE 4 TUNISIAN WORKSPACE WORKFLOWS
     ====================================================== */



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
              verifiedBy: status === 'valide' ? currentUser?.name || '' : d.verifiedBy,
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
                    actor: currentUser?.name || '',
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







  const verifyClientFile: AppContextValue['verifyClientFile'] = (fileId, nextStatus) => {
    const actor = currentUser?.name || '';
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



  const createAccountingTask: AppContextValue['createAccountingTask'] = (payload) => {
    const created: AccountingTask = {
      ...payload,
      id: nextId('TSK'),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setAccountingTasks((prev) => [created, ...prev]);
    addGlobalEvent({
      userName: currentUser?.name || '',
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
      userName: currentUser?.name || '',
      userRole: currentUser?.role || 'accountant',
      category: 'validation',
      action: `Obligation terminée (${target.obligationLabel})`,
      target: `${target.companyName} · ${target.periodLabel}`,
      details: `Clôturée par ${currentUser?.name || ''}`,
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
    // Saved settings may hold only some fields: the template fills the rest, so no page reads an undefined list.
    const saved = invoicingSettings.find((s) => s.clientId === clientId);
    return { ...DEFAULT_INVOICING_SETTINGS_TEMPLATE, ...(saved || {}), clientId };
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

  // =====================================================================================
  // SERVER BRIDGE (MIZAN): every collection comes from GET /api/workspace (scoped by role on the
  // server) and every action calls the backend. Nothing is decided here; the server refuses what a
  // role may not do and the approval gate stays server-side.
  // =====================================================================================
  const [monthlyFinancial, setMonthlyFinancial] = useState<MonthlyPoint[]>([]);
  const [platformActivity, setPlatformActivity] = useState<ActivityPoint[]>([]);
  const [deadlineRadar, setDeadlineRadar] = useState<RadarItem[]>([]);
  const [cashflow, setCashflow] = useState<Record<string, Cashflow>>({});
  const [legalPoints, setLegalPoints] = useState<LegalPoint[]>([]);
  const [obligations, setObligations] = useState<ServerObligation[]>([]);
  const [serverKpis, setServerKpis] = useState({
    documentsAnalyzed: 0,
    transactionsReconciled: 0,
    anomaliesDetected: 0,
    pendingValidations: 0,
  });
  const [authChecked, setAuthChecked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const synced = useRef<Record<string, Map<string, string>>>({});
  const langRef = useRef(language);
  langRef.current = language;

  const meToAuthUser = (me: { username: string; role: UserRole; client_id: string | null; client_name: string | null; full_name?: string | null; email?: string | null }): AuthUser => {
    const name = me.role === 'client' ? me.client_name || me.username : me.full_name || me.username;
    return {
      id: me.username,
      name,
      email: me.email || me.username,
      role: me.role,
      roleLabelFr: me.role === 'admin' ? 'Administrateur' : me.role === 'accountant' ? 'Expert-Comptable' : 'Espace Client',
      roleLabelEn: me.role === 'admin' ? 'Administrator' : me.role === 'accountant' ? 'Accountant' : 'Client Portal',
      roleLabelAr: me.role === 'admin' ? 'مدير المنصة' : me.role === 'accountant' ? 'محاسب' : 'فضاء الحريف',
      initials: name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase(),
      companyName: me.client_name || undefined,
      clientId: me.client_id || undefined,
      accountantId: me.role === 'accountant' ? me.username : undefined,
      isDemo: true,
    };
  };

  const notifText = (n: { kind: string; params: Record<string, unknown> }) => {
    const p = n.params || {};
    const s = (k: string) => String(p[k] ?? '');
    const lang = langRef.current;
    const L: Record<string, [string, string, string]> = {
      newRequest: [`Nouvelle demande : ${s('client')}`, `New request: ${s('client')}`, `طلب جديد: ${s('client')}`],
      toApprove: [`À valider : ${s('client')}`, `To approve: ${s('client')}`, `للمصادقة: ${s('client')}`],
      criticalAlert: [`Alerte critique : ${s('client')}`, `Critical alert: ${s('client')}`, `تنبيه حرج: ${s('client')}`],
      messageReceived: [`Nouveau message du cabinet : ${s('subject')}`, `New message from the firm: ${s('subject')}`, `رسالة جديدة من المكتب: ${s('subject')}`],
      documentRequested: [`Document demandé : ${s('subject')}`, `Document requested: ${s('subject')}`, `وثيقة مطلوبة: ${s('subject')}`],
      clientsAssigned: [`${s('n')} client(s) vous sont attribués`, `${s('n')} client(s) assigned to you`, `تم إسناد ${s('n')} حريف إليك`],
      signupPending: [`Nouvelle inscription à valider : ${s('company')} (${s('user')})`, `New sign-up to approve: ${s('company')} (${s('user')})`, `تسجيل جديد للموافقة: ${s('company')} (${s('user')})`],
      settingsChanged: [`Paramètres modifiés par ${s('by')}`, `Settings changed by ${s('by')}`, `غيّر ${s('by')} الإعدادات`],
    };
    const row = L[n.kind] || [n.kind, n.kind, n.kind];
    return lang === 'ar' ? row[2] : lang === 'en' ? row[1] : row[0];
  };
  const notifDetail = (n: { kind: string; params: Record<string, unknown> }) => {
    const p = n.params || {};
    if (n.kind === 'criticalAlert' && Array.isArray(p.codes)) return (p.codes as string[]).join(' · ');
    if (n.kind === 'toApprove' && p.kind) return String(p.kind);
    if (n.kind === 'newRequest' && p.channel) return String(p.channel);
    return '';
  };
  const notifTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const pad = (x: number) => String(x).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  // Read locally but not yet confirmed by the server: a poll arriving in between must not show them unread again.
  const readLocally = useRef(new Set<string>());
  // Decisions already taken in this tab: a snapshot fetched before the server recorded them must not bring the
  // card back. mutationSeq drops any snapshot whose request started before the latest action.
  const decidedLocally = useRef(new Map<string, ValidationStatus>());
  const mutationSeq = useRef(0);
  const pendingWrites = useRef(0); // record saves still in flight: a snapshot now would undo them on screen

  const ROUTES: Record<string, Record<string, string>> = {
    accountant: { '/a-valider': '/validation', '/dossiers-clients': '/client-files', '/calendrier': '/calendar' },
    client: { '/documents-demandes': '/client/missing-documents', '/messages': '/client/messages', '/suivi': '/client/tracking', '/': '/client' },
    admin: { '/parametres': '/admin/settings', '/comptables': '/admin/accountants', '/': '/admin' },
  };
  const mapRoute = (role: UserRole, route: string) => {
    if (route.startsWith('/dossiers/')) return role === 'client' ? '/client/requests' : '/requests';
    if (route.startsWith('/validation')) return '/validation';
    return ROUTES[role]?.[route] ?? route;
  };

  const RECORD_SETTERS: Record<string, [string, (items: any[]) => void]> = {
    customer: ['commercialCustomers', setCommercialCustomers],
    supplier: ['commercialSuppliers', setCommercialSuppliers],
    product: ['catalogProducts', setCatalogProducts],
    invoice: ['salesInvoices', setSalesInvoices],
    quote: ['salesQuotes', setSalesQuotes],
    delivery_note: ['deliveryNotes', setDeliveryNotes],
    credit_note: ['creditNotes', setCreditNotes],
    payment: ['invoicePayments', setInvoicePayments],
    invoicing_settings: ['invoicingSettings', setInvoicingSettings],
    task: ['accountingTasks', setAccountingTasks],
    onboarding_doc: ['onboardingDocs', setOnboardingDocs],
    folder: ['clientFolders', setClientFolders],
    bank_tx: ['transactions', setTransactions],
  };
  const recordId = (kind: string, item: any) => (kind === 'invoicing_settings' ? `settings-${item.clientId}` : String(item.id));

  const applySnapshot = useCallback((s: any) => {
    const role: UserRole = s.role;
    for (const [kind, [key, setter]] of Object.entries(RECORD_SETTERS)) {
      const items: any[] = Array.isArray(s[key]) ? s[key] : [];
      synced.current[kind] = new Map(items.map((it) => [recordId(kind, it), JSON.stringify(it)]));
      setter(items);
    }
    setAnalyzedFiles(s.analyzedFiles || []);
    setAnomalies(s.anomalies || []);
    setDocuments(s.documents || []);
    setClientRequests(s.clientRequests || []);
    setValidations(
      (s.validations || []).map((v: ValidationItem) => {
        const local = decidedLocally.current.get(v.id);
        if (!local) return v;
        if (v.status !== 'pending') decidedLocally.current.delete(v.id); // the server has it now
        return v.status === 'pending' ? { ...v, status: local } : v;
      })
    );
    setActivityLogs(s.activityLogs || []);
    setNotifications(
      (s.notifications || []).map((n: any) => ({
        ...n,
        title: notifText(n),
        description: notifDetail(n),
        route: n.kind === 'criticalAlert' && role === 'accountant' ? '/anomalies' : mapRoute(role, n.route),
        time: notifTime(String(n.time)),
        read: n.read || readLocally.current.has(n.id),
      }))
    );
    setPlatformUsers(s.platformUsers || []);
    setAccountants(s.accountants || []);
    setClientCompanies(s.clientCompanies || []);
    if (s.rolePermissions) setRolePermissions(s.rolePermissions);
    setGlobalEvents(s.globalEvents || []);
    if (s.systemSettings) setSystemSettings((prev) => ({ ...prev, ...s.systemSettings }));
    setMissingDocRequests(s.missingDocRequests || []);
    setClientMessages(s.clientMessages || []);
    setClientFiles(s.clientFiles || []);
    setAccountingPeriods(s.accountingPeriods || []);
    setMonthlyFinancial(s.monthlyFinancial || []);
    setPlatformActivity(s.platformActivity || []);
    setDeadlineRadar(s.deadlineRadar || []);
    setCashflow(s.cashflow || {});
    setLegalPoints(s.legalPoints || []);
    setObligations(s.obligations || []);
    if (s.kpis) setServerKpis(s.kpis);
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    const seq = mutationSeq.current;
    try {
      const snap = await api('/workspace');
      if (seq !== mutationSeq.current || pendingWrites.current > 0) return; // stale: the next refresh applies
      applySnapshot(snap);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setCurrentUser(null);
    }
  }, [applySnapshot]);

  useEffect(() => {
    api('/auth/me')
      .then((me) => {
        setCurrentUser(meToAuthUser(me));
        if (me.locale && ['fr', 'en', 'ar'].includes(me.locale)) setLanguage(me.locale);
      })
      .catch(() => setCurrentUser(null))
      .finally(() => setAuthChecked(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setLoaded(false);
      return;
    }
    refresh();
    const timer = setInterval(refresh, 12000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  const fail = (e: unknown, title = 'Action refusée') => {
    addToast({ type: 'error', title, description: e instanceof Error ? e.message : String(e) });
  };
  const run = (p: Promise<unknown>, ok?: string) => {
    mutationSeq.current += 1;
    return p
      .then(() => {
        if (ok) addToast({ type: 'success', title: ok });
        return refresh();
      })
      .catch((e) => {
        fail(e);
        return refresh();
      });
  };

  // Records the server stores for screens our pipeline does not model (invoicing, tasks, folders, bank lines):
  // any change made by the existing screen logic is saved; the server recomputes totals and checks the role.
  const syncKind = (kind: string, list: any[]) => {
    if (!currentUser || !loaded) return;
    const prev = synced.current[kind] ?? new Map<string, string>();
    const next = new Map<string, string>();
    for (const item of list) {
      const id = recordId(kind, item);
      const json = JSON.stringify(item);
      next.set(id, json);
      if (prev.get(id) !== json) {
        mutationSeq.current += 1;
        pendingWrites.current += 1;
        api(`/workspace/records/${kind}`, { method: 'PUT', body: { data: { ...item, id } } })
          .catch((e) => fail(e, 'Enregistrement refusé'))
          .finally(() => {
            pendingWrites.current -= 1;
          });
      }
    }
    for (const id of prev.keys()) {
      if (!next.has(id)) api(`/workspace/records/${kind}/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch((e) => fail(e));
    }
    synced.current[kind] = next;
  };
  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => syncKind('customer', commercialCustomers), [commercialCustomers]);
  useEffect(() => syncKind('supplier', commercialSuppliers), [commercialSuppliers]);
  useEffect(() => syncKind('product', catalogProducts), [catalogProducts]);
  useEffect(() => syncKind('invoice', salesInvoices), [salesInvoices]);
  useEffect(() => syncKind('quote', salesQuotes), [salesQuotes]);
  useEffect(() => syncKind('delivery_note', deliveryNotes), [deliveryNotes]);
  useEffect(() => syncKind('credit_note', creditNotes), [creditNotes]);
  useEffect(() => syncKind('payment', invoicePayments), [invoicePayments]);
  useEffect(() => syncKind('invoicing_settings', invoicingSettings), [invoicingSettings]);
  useEffect(() => syncKind('task', accountingTasks), [accountingTasks]);
  useEffect(() => syncKind('onboarding_doc', onboardingDocs), [onboardingDocs]);
  useEffect(() => syncKind('folder', clientFolders), [clientFolders]);
  useEffect(() => syncKind('bank_tx', transactions), [transactions]);
  /* eslint-enable react-hooks/exhaustive-deps */

  const CATEGORY_FOLDER: Record<string, string> = {
    invoices: '02_comptabilite_mensuelle/factures_achat',
    bank_statements: '02_comptabilite_mensuelle/releves_bancaires',
    receipts: '02_comptabilite_mensuelle/pieces_justificatives',
    tax_documents: '04_declarations_fiscales',
    supporting_documents: '07_correspondances',
  };
  const thisPeriod = (year?: number, month?: number) => {
    const d = new Date();
    return `${year ?? d.getFullYear()}-${String(month ?? d.getMonth() + 1).padStart(2, '0')}`;
  };
  const needFile = (f?: File | null) => {
    if (f instanceof File) return true;
    addToast({ type: 'error', title: 'Choisissez un fichier', description: 'Sélectionnez le fichier à envoyer.' });
    return false;
  };
  const readOnly = (title: string) =>
    addToast({ type: 'warning', title, description: 'Règle appliquée par le serveur (non modifiable ici).' });
  const toCompanyBody = (c: Partial<ClientCompany> & { regime?: string; preferredLanguage?: string }) => {
    const body: Record<string, unknown> = {
      display_name: c.name,
      tax_id: c.matriculeFiscal,
      rne_number: c.rneNumber,
      city: c.city,
      contact_person: c.contactPerson,
      contact_email: c.email,
      contact_phone: c.phone,
      status: c.status === 'pending_onboarding' ? 'onboarding' : c.status,
      regime: c.regime ?? (c.taxRegime ? (/forfait/i.test(c.taxRegime) ? 'forfait' : 'reel') : undefined),
      sector: c.sector && ['services', 'goods', 'mixed'].includes(c.sector) ? c.sector : undefined,
    };
    return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined && v !== ''));
  };
  const usernameFrom = (email: string, name: string) =>
    (email.split('@')[0] || name)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 60) || `user${Date.now()}`;

  const server = {
    kpis: { ...serverKpis, pendingValidations: validations.filter((v) => v.status === 'pending').length },
    monthlyFinancial,
    platformActivity,
    deadlineRadar,
    cashflow,
    legalPoints,
    obligations,
    authChecked,
    loaded,
    refresh,
    setLanguage: (lang: Language) => {
      setLanguage(lang);
      langRef.current = lang;
      if (currentUser) {
        api('/auth/me/locale', { method: 'POST', body: { locale: lang } }).catch(() => undefined);
        void refresh(); // notification titles are written in the chosen language
      }
    },
    loginAsRole: () => null,
    loginWithEmail: async (username: string, _role?: UserRole, password?: string) => {
      try {
        await api('/auth/login', { method: 'POST', body: { username: username.trim(), password: password ?? '' } });
        const me = await api('/auth/me');
        const user = meToAuthUser(me);
        setCurrentUser(user);
        if (me.locale && ['fr', 'en', 'ar'].includes(me.locale)) setLanguage(me.locale);
        return user;
      } catch (e) {
        fail(e, 'Connexion refusée');
        return null;
      }
    },
    logout: () => {
      sessionStorage.removeItem('mizan.clientFolder');
      api('/auth/logout', { method: 'POST' }).catch(() => undefined);
      setCurrentUser(null);
    },
    updateMyProfile: () => readOnly('Profil géré par l’administrateur'),
    // Checked and stored by the server (argon2 hash in MySQL); the browser never keeps a password.
    changePassword: async (current: string, next: string) => {
      try {
        await api('/auth/me/password', { method: 'POST', body: { current, new: next } });
        addToast({ type: 'success', title: 'Mot de passe mis à jour' });
        return true;
      } catch (err) {
        addToast({ type: 'error', title: (err as Error).message || 'Mot de passe actuel incorrect' });
        return false;
      }
    },
    resetUserPasswordSimulation: () => readOnly('Réinitialisation : contactez l’administrateur du cabinet'),
    setRequireValidationForAll: () => readOnly('La validation humaine est obligatoire'),
    markAllNotificationsRead: () => {
      setNotifications((prev) => prev.map((n) => {
        readLocally.current.add(n.id);
        return { ...n, read: true };
      }));
      api('/notifications/read', { method: 'POST', body: { ids: null } }).catch(() => undefined);
    },
    markNotificationRead: (id: string) => {
      readLocally.current.add(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      api('/notifications/read', { method: 'POST', body: { ids: [id] } }).catch(() => undefined);
    },
    handleValidationDecision: (id: string, decision: ValidationStatus, note?: string) => {
      setValidations((prev) => prev.map((v) => (v.id === id ? { ...v, status: decision, reviewerNote: note } : v)));
      decidedLocally.current.set(id, decision);
      const item = validations.find((v) => v.id === id) as any;
      const undo = (e: unknown) => {
        decidedLocally.current.delete(id); // refused by the server: the card comes back with the error
        throw e;
      };
      if (decision === 'approved') {
        run(api(`/outbox/${id}/approve`, { method: 'POST', body: { subject: item?.subject, body: item?.body } }).catch(undo), 'Validé et envoyé');
      } else {
        const reason = (note || '').trim() || (decision === 'changes_requested' ? 'Modifications demandées' : 'Rejeté par le comptable');
        run(api(`/outbox/${id}/reject`, { method: 'POST', body: { reason } }).catch(undo), 'Décision enregistrée');
      }
    },
    updateAnomalyStatus: (id: string, status: AnomalyStatus) => {
      setAnomalies((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
      // The server keeps the exact decision: resolved, dismissed, or acknowledged (= under investigation).
      const s = status === 'investigating' ? 'acknowledged' : status === 'open' ? 'acknowledged' : status;
      run(api(`/alerts/${id}/decision`, { method: 'POST', body: { status: s } }));
    },
    createPlatformUser: (u: Omit<PlatformUser, 'id' | 'createdAt' | 'lastLogin'>) => {
      // The server checks every field again (phone +216 and 8 digits, e-mail, name, password strength).
      const username = (u.username || usernameFrom(u.email, u.name)).trim().toLowerCase();
      run(
        api('/admin/users', {
          method: 'POST',
          body: {
            username,
            password: u.password,
            role: u.role,
            client_id: u.role === 'client' ? u.clientId : null,
            locale: langRef.current,
            full_name: u.name || null,
            email: u.email || null,
            phone: u.phone || null,
          },
        }),
        `Compte créé : ${username}`
      );
    },
    updatePlatformUser: (id: string, patch: Partial<PlatformUser>) => {
      const calls: Promise<unknown>[] = [];
      const body = Object.fromEntries(
        Object.entries({ full_name: patch.name, email: patch.email, phone: patch.phone }).filter(([, v]) => v !== undefined)
      );
      if (Object.keys(body).length) calls.push(api(`/admin/users/${id}`, { method: 'PUT', body }));
      if (patch.status) calls.push(api(`/admin/users/${id}/active`, { method: 'POST', body: { active: patch.status === 'active' } }));
      if (patch.password && patch.password.length >= 10) calls.push(api(`/admin/users/${id}/password`, { method: 'POST', body: { password: patch.password } }));
      run(Promise.all(calls), 'Utilisateur mis à jour');
    },
    toggleUserStatus: (id: string, next: UserAccountStatus) =>
      run(api(`/admin/users/${id}/active`, { method: 'POST', body: { active: next === 'active' } }), 'Statut mis à jour'),
    createAccountant: (acc: Omit<AccountantProfile, 'id'>) => {
      const password = generatePassword();
      const username = usernameFrom(acc.email, acc.name);
      api('/admin/users', {
        method: 'POST',
        body: { username, password, role: 'accountant', locale: langRef.current, full_name: acc.name, email: acc.email || null, phone: acc.phone || null },
      })
        .then(() =>
          acc.assignedClientIds?.length
            ? api(`/admin/accountants/${username}/clients`, { method: 'PUT', body: { client_ids: acc.assignedClientIds } })
            : null
        )
        .then(() => {
          addToast({ type: 'success', title: `Comptable créé : ${username}`, description: `Mot de passe initial : ${password}` });
          return refresh();
        })
        .catch((e) => fail(e));
    },
    updateAccountant: (id: string, patch: Partial<AccountantProfile>) => {
      const body = Object.fromEntries(
        Object.entries({ full_name: patch.name, email: patch.email, phone: patch.phone }).filter(([, v]) => v !== undefined)
      );
      const calls: Promise<unknown>[] = [];
      if (Object.keys(body).length) calls.push(api(`/admin/users/${id}`, { method: 'PUT', body }));
      if (patch.assignedClientIds) calls.push(api(`/admin/accountants/${id}/clients`, { method: 'PUT', body: { client_ids: patch.assignedClientIds } }));
      if (patch.status) calls.push(api(`/admin/users/${id}/active`, { method: 'POST', body: { active: patch.status !== 'inactive' } }));
      run(Promise.all(calls), 'Comptable mis à jour');
    },
    assignClientsToAccountant: (accountantId: string, clientIds: string[]) =>
      run(api(`/admin/accountants/${accountantId}/clients`, { method: 'PUT', body: { client_ids: clientIds } }), 'Attribution enregistrée'),
    createClientCompany: (company: Omit<ClientCompany, 'id' | 'createdAt'>) => {
      api('/admin/companies', { method: 'POST', body: toCompanyBody(company) })
        .then((c: any) =>
          company.assignedAccountantId
            ? api(`/admin/accountants/${company.assignedAccountantId}/clients`, {
                method: 'PUT',
                body: { client_ids: [...(accountants.find((a) => a.id === company.assignedAccountantId)?.assignedClientIds || []), c.id] },
              })
            : null
        )
        .then(() => {
          addToast({ type: 'success', title: 'Entreprise créée' });
          return refresh();
        })
        .catch((e) => fail(e));
    },
    updateClientCompany: (id: string, patch: Partial<ClientCompany>) => {
      const calls: Promise<unknown>[] = [];
      const body = toCompanyBody(patch);
      if (Object.keys(body).length) calls.push(api(`/admin/companies/${id}`, { method: 'PUT', body }));
      if (patch.assignedAccountantId) {
        const acc = accountants.find((a) => a.id === patch.assignedAccountantId);
        if (acc && !acc.assignedClientIds.includes(id))
          calls.push(api(`/admin/accountants/${acc.id}/clients`, { method: 'PUT', body: { client_ids: [...acc.assignedClientIds, id] } }));
      }
      run(Promise.all(calls), 'Entreprise mise à jour');
    },
    toggleRolePermission: () => readOnly('Permissions appliquées par le serveur'),
    resetRolePermissions: () => readOnly('Permissions appliquées par le serveur'),
    updateSystemSettings: (next: SystemSettingsConfig) => {
      if (!next.requireHumanValidation) readOnly('La validation humaine reste obligatoire');
      run(
        api('/admin/settings', {
          method: 'PUT',
          body: {
            platform_name: next.platformName,
            support_email: next.supportEmail,
            default_language: next.defaultLanguage,
            allow_client_self_upload: next.allowClientSelfUpload,
            notify_critical_alerts: next.criticalAnomalyAlerts,
          },
        }),
        'Paramètres enregistrés'
      );
    },
    submitClientRequest: (payload: Parameters<AppContextValue['submitClientRequest']>[0] & { realFiles?: File[] }) => {
      const text = [payload.subject, payload.description].filter(Boolean).join('\n');
      if (!text.trim()) {
        addToast({ type: 'error', title: 'Décrivez votre demande' });
        return null;
      }
      run(api('/portal/requests', { method: 'POST', body: form({ text }, payload.realFiles || []) }), 'Demande envoyée au cabinet');
      return {
        id: `pending-${Date.now()}`,
        clientName: currentUser?.companyName || '',
        contactEmail: '',
        subject: payload.subject,
        category: payload.category,
        dateReceived: new Date().toISOString(),
        priority: payload.priority,
        status: 'received',
        originalMessage: text,
        aiInterpretation: '',
        requiredDocuments: [],
        receivedDocuments: payload.files.map((f) => f.fileName),
        missingDocuments: [],
        suggestedResponse: '',
      } as ClientRequest;
    },
    requestMissingDocumentFromClient: (p: { requestId?: string; clientId?: string; documentName: string; reason: string; deadline?: string }) => {
      const clientId = p.clientId || clientRequests.find((r) => r.id === p.requestId)?.clientId;
      if (!clientId) {
        addToast({ type: 'error', title: 'Client inconnu' });
        return;
      }
      run(
        api(`/dms/${clientId}/missing`, {
          method: 'POST',
          body: { label: p.documentName, reason: p.reason || p.documentName, deadline: p.deadline || null },
        }),
        'Relance préparée : à valider avant envoi'
      );
    },
    uploadMissingDocument: (missingDocId: string, file: { fileName: string; realFile?: File }) => {
      const m = missingDocRequests.find((x) => x.id === missingDocId);
      if (!m || !needFile(file.realFile)) return;
      run(api(`/portal/files/${m.requestId}/documents`, { method: 'POST', body: form({}, [file.realFile as File]) }), 'Document envoyé');
    },
    uploadClientDocument: (p: { fileName: string; category: DocumentCategory; summary?: string; realFile?: File }) => {
      if (!needFile(p.realFile)) return null;
      const folder = CATEGORY_FOLDER[p.category] || '07_correspondances';
      run(
        api('/portal/dms/upload', {
          method: 'POST',
          body: form({ folder, period: folder.startsWith('02_') ? thisPeriod() : '', note: p.summary || '' }, [p.realFile as File]),
        }),
        'Document déposé'
      );
      return null;
    },
    sendClientMessage: (p: { clientId: string; content: string; senderRole: 'client' | 'accountant' }) => {
      if (!p.content.trim()) return;
      if (currentUser?.role === 'accountant') {
        run(
          api('/workspace/messages', { method: 'POST', body: { client_id: p.clientId, body: p.content, language: langRef.current } }),
          'Message envoyé'
        );
      } else {
        run(api('/portal/requests', { method: 'POST', body: form({ text: p.content }) }), 'Message envoyé au cabinet');
      }
    },
    markClientMessagesRead: (clientId: string) =>
      setClientMessages((prev) => prev.map((m) => (m.clientId === clientId ? { ...m, read: true } : m))),
    updateClientCompanyProfile: (_companyId: string, patch: { contactPerson: string; email: string; phone: string }) =>
      run(
        api('/portal/profile', {
          method: 'PATCH',
          body: { contact_person: patch.contactPerson, contact_email: patch.email || '', contact_phone: patch.phone },
        }),
        'Contact mis à jour'
      ),
    onboardNewClientCompany: (payload: Parameters<AppContextValue['onboardNewClientCompany']>[0]) => {
      const optimistic = { ...payload.company, id: `pending-${Date.now()}`, createdAt: new Date().toISOString() } as ClientCompany;
      api('/admin/companies', { method: 'POST', body: toCompanyBody(payload.company) })
        .then(async (c: any) => {
          const acc = payload.clientAccount;
          if (acc && (acc.email || acc.name)) {
            // No default password anywhere: the admin's choice, or a random one shown once. Only its hash is stored.
            const generated = !(acc.password && acc.password.length >= 10);
            const password = generated
              ? generatePassword()
              : acc.password;
            const username = usernameFrom(acc.email, acc.name);
            await api('/admin/users', {
              method: 'POST',
              body: { username, password, role: 'client', client_id: c.id, locale: 'fr', full_name: acc.name, email: acc.email || null, phone: acc.phone || null },
            });
            if (generated) addToast({ type: 'success', title: `Compte client créé : ${username}`, description: `Mot de passe initial : ${password}` });
          }
          for (const [docType, st] of Object.entries(payload.docStatuses)) {
            const tpl = ONBOARDING_DOC_TEMPLATES.find((x) => x.docType === docType);
            await api('/workspace/records/onboarding_doc', {
              method: 'PUT',
              body: { data: { id: `onb-${c.id}-${docType}`, clientId: c.id, docType, label: tpl?.label || docType, status: st.status, fileName: st.fileName } },
            });
          }
          addToast({ type: 'success', title: `Dossier client créé : ${c.display_name}` });
          return refresh();
        })
        .catch((e) => fail(e));
      return optimistic;
    },
    uploadClientFile: (p: Parameters<AppContextValue['uploadClientFile']>[0] & { realFile?: File }) => {
      // Sub-folder: the monthly category, or the label's slug (the server knows the same tree and checks it).
      const SUB_SLUGS: Record<string, string> = {
        Patente: 'patente', Statuts: 'statuts', 'CIN du dirigeant': 'cin_dirigeant', 'Contrat de location': 'contrat_location',
        RNE: 'rne', 'Affiliation CNSS': 'affiliation_cnss', 'Retenues sur achats': 'retenues_achats',
        'Retenues sur ventes': 'retenues_ventes', 'Attestations et justificatifs': 'attestations',
        'Déclarations mensuelles': 'declarations_mensuelles', 'Acomptes provisionnels': 'acomptes',
        'Impôt sur les sociétés (IS)': 'is', Bilan: 'bilan', 'État de résultat': 'etat_resultat', Annexes: 'annexes',
        'Documents de clôture': 'cloture', 'Déclarations CNSS': 'declarations_cnss',
        'Déclarations des employés': 'declarations_employes', 'Documents du personnel': 'personnel',
        'Demandes clients': 'demandes_clients', 'Documents complémentaires': 'complementaires', Messages: 'messages',
      };
      const sub = p.folderKey === '02_comptabilite_mensuelle' ? p.monthlyCategory : SUB_SLUGS[p.subCategoryLabel];
      const folder = sub ? `${p.folderKey}/${sub}` : p.folderKey;
      const periodic = p.folderKey === '02_comptabilite_mensuelle' || p.folderKey === '03_retenues_source';
      const optimistic = { ...p, id: `pending-${Date.now()}`, uploadDate: new Date().toISOString(), uploadedBy: currentUser?.name || '', uploadedByRole: currentUser?.role || 'client', status: 'processing', clientVisible: p.clientVisible ?? true, history: [] } as unknown as ClientFile;
      if (!needFile(p.realFile)) return optimistic;
      const fields = { folder, period: periodic ? thisPeriod(p.year, p.month) : '', note: p.subCategoryLabel || '' };
      const req =
        currentUser?.role === 'client'
          ? api('/portal/dms/upload', { method: 'POST', body: form(fields, [p.realFile as File]) })
          : api(`/dms/${p.clientId}/upload`, { method: 'POST', body: form({ ...fields, client_visible: String(p.clientVisible ?? true) }, [p.realFile as File]) });
      run(req, 'Document déposé : analyse en cours');
      return optimistic;
    },
    renameClientFile: () => readOnly('Les pièces déposées ne sont pas renommées (preuve)'),
    deleteClientFile: () => readOnly('Les pièces déposées ne sont pas supprimées (preuve)'),
    verifyClientFile: () => readOnly('Le statut vient de l’analyse et des validations'),
    updateAccountingPeriod: (p: { clientId: string; year: number; month: number; workflowStage: MonthlyWorkflowStage }) =>
      run(
        api(`/dms/${p.clientId}/workflow`, { method: 'PUT', body: { period: thisPeriod(p.year, p.month), stage: p.workflowStage } }),
        'Étape mise à jour'
      ),
  };

  const value: AppContextValue = {
    language,
    t: TRANSLATIONS[language],
    isRTL,
    currentUser,
    isAuthenticated,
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
    addToast,
    toasts,
    dismissToast,
    logActivity,
    handleReconciliationAction,
    autoThreshold,
    setAutoThreshold,
    requireValidationForAll,
    platformUsers,
    accountants,
    clientCompanies,
    rolePermissions,
    globalEvents,
    addGlobalEvent,
    systemSettings,
    missingDocRequests,
    clientMessages,
    onboardingDocs,
    updateOnboardingDocStatus,
    clientFolders,
    createClientFolder,
    clientFiles,
    accountingPeriods,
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
    ...server,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
