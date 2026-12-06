export type Language = 'fr' | 'en' | 'ar';

export type UserRole = 'admin' | 'accountant' | 'client';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabelFr: string;
  roleLabelEn: string;
  roleLabelAr: string;
  initials: string;
  phone?: string;
  jobTitle?: string;
  avatarColor?: string;
  companyName?: string;
  clientId?: string;
  accountantId?: string;
  isDemo: true;
}

export type AgentId = 'document' | 'reconciliation' | 'detective' | 'assistant';

export interface AgentMeta {
  id: AgentId;
  name: string;
  roleFr: string;
  roleEn: string;
  roleAr: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

export type DocumentCategory =
  | 'invoices'
  | 'bank_statements'
  | 'receipts'
  | 'tax_documents'
  | 'supporting_documents';

export type DocumentStatus =
  | 'analyzed'
  | 'processing'
  | 'needs_review'
  | 'error'
  | 'pending'
  | 'received'
  | 'validated'
  | 'rejected';

export interface ManagedDocument {
  id: string;
  fileName: string;
  fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV';
  fileSize: string;
  category: DocumentCategory;
  client: string;
  clientId?: string;
  uploadedByUserId?: string;
  uploadedByRole?: UserRole;
  uploadDate: string;
  status: DocumentStatus;
  amountTnd?: number;
  taxId?: string;
  summary: string;
  clientVisible?: boolean;
}

export interface ExtractedInvoiceData {
  supplierName: string;
  supplierAddress: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  // null = not found in the document (never a default value)
  htAmount: number | null;
  vatRate: number | null;
  vatAmount: number | null;
  timbreFiscal: number | null;
  ttcAmount: number | null;
  currency: 'TND' | ''; // '' = no currency written in the document
  taxId: string;
  lineItems: {
    description: string;
    qty: number | null;
    unitPrice: number | null;
    total: number | null;
  }[];
}

export interface AIAnalysisResult {
  confidenceScore: number | null; // measured: reading confidence × share of checks passed; null = nothing checked
  validity: 'valid' | 'warning' | 'invalid';
  missingInformation: string[];
  detectedInconsistencies: string[];
  explanation: string;
  agent: AgentId;
  analyzedAt: string;
  checks?: { rule: string; label: string; ok: boolean; detail: string }[]; // the real validation checks
  source?: string | null; // pdf_text | xml | photo
}

export interface AnalyzedFileItem {
  id: string;
  fileName: string;
  fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV';
  size: string;
  date: string;
  client: string;
  status: 'analyzed' | 'pending' | 'analyzing' | 'attention';
  extracted: ExtractedInvoiceData;
  analysis: AIAnalysisResult;
}

export type ReconciliationStatus = 'matched' | 'potential_match' | 'unmatched';

export interface BankTransaction {
  id: string;
  date: string;
  bankReference: string;
  bankName: string;
  description: string;
  client: string;
  amount: number;
  type: 'debit' | 'credit';
  relatedInvoiceId?: string;
  relatedInvoiceNumber?: string;
  matchingConfidence: number;
  status: ReconciliationStatus;
  reviewed?: boolean;
  decision?: 'confirmed' | 'rejected' | 'reviewed'; // what the accountant decided on this line
  decidedAt?: string;
  suggestion?: {
    invoiceNumber: string;
    supplier: string;
    invoiceDate: string;
    invoiceAmount: number;
    amountDiff: number;
    dateDiffDays: number;
    supplierSimilarity: number;
    explanation: string;
  };
}

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';
export type AnomalyStatus = 'open' | 'investigating' | 'resolved' | 'dismissed';

export interface AnomalyItem {
  id: string;
  type: string;
  typeKey:
    | 'duplicate_invoice'
    | 'unexpected_vat'
    | 'line_mismatch'
    | 'unusual_payment'
    | 'duplicate_transaction';
  supplier: string;
  client: string;
  amount: number;
  detectionDate: string;
  riskLevel: RiskLevel;
  riskScore: number;
  status: AnomalyStatus;
  description: string;
  relatedDocuments: string[];
  relatedTransactions: string[];
  detectedValues: { label: string; value: string }[];
  expectedValues: { label: string; value: string }[];
  aiExplanation: string;
  recommendedAction: string;
  agent: AgentId;
  decidedBy?: string | null;
  decidedAt?: string | null;
}

export type ClientRequestStatus =
  | 'received'
  | 'processing'
  | 'waiting_documents'
  | 'waiting_validation'
  | 'completed';

export type PriorityLevel = 'urgent' | 'high' | 'normal' | 'low';

export type RequestTimelineStepKey =
  | 'submitted'
  | 'docs_received'
  | 'ai_analysis'
  | 'accountant_review'
  | 'missing_docs_requested'
  | 'validation_completed'
  | 'completed';

export type RequestTimelineStepStatus = 'completed' | 'current' | 'upcoming' | 'attention';

export interface RequestTimelineEvent {
  id: string;
  requestId: string;
  stepKey: RequestTimelineStepKey;
  title: string;
  description: string;
  date: string;
  status: RequestTimelineStepStatus;
  actorLabel: string;
}

export interface ClientRequest {
  id: string;
  clientId?: string;
  assignedAccountantId?: string;
  clientName: string;
  contactEmail: string;
  subject: string;
  category: string;
  requestType?: 'invoice_processing' | 'bank_analysis' | 'tax_documentation' | 'accounting_question' | 'other';
  period?: string;
  dateReceived: string;
  priority: PriorityLevel;
  status: ClientRequestStatus;
  originalMessage: string;
  aiInterpretation: string;
  requiredDocuments: string[];
  receivedDocuments: string[];
  missingDocuments: string[];
  suggestedResponse: string;
  draftSent?: boolean;
  attachedDocumentIds?: string[];
  timeline?: RequestTimelineEvent[];
}

export type MissingDocumentStatus = 'pending' | 'uploaded' | 'verified';

export interface MissingDocumentRequest {
  id: string;
  clientId: string;
  companyName: string;
  requestId: string;
  requestSubject: string;
  accountantId: string;
  accountantName: string;
  documentName: string;
  reason: string;
  requestedAt: string;
  deadline?: string;
  status: MissingDocumentStatus;
  uploadedDocumentId?: string;
  uploadedFileName?: string;
  uploadedAt?: string;
}

export interface ClientMessage {
  id: string;
  clientId: string;
  companyName: string;
  accountantId: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'accountant';
  content: string;
  timestamp: string;
  read: boolean;
  attachmentDocId?: string;
  attachmentName?: string;
  requestId?: string;
}

export type ValidationStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';

export interface ValidationItem {
  id: string;
  pendingAction: string;
  actionCategory: 'reconciliation' | 'anomaly' | 'tax_filing' | 'accounting_entry';
  client: string;
  relatedDocument: string;
  aiRecommendation: string;
  date: string;
  priority: PriorityLevel;
  status: ValidationStatus;
  agent: AgentId;
  confidence: number;
  evidenceUsed: string[];
  extractedData: { label: string; value: string }[];
  explanation: string;
  potentialRisks: string[];
  reviewerNote?: string;
}

export interface ActivityLogEntry {
  id: string;
  actorType: 'ai' | 'user';
  actorName: string;
  agentId?: AgentId;
  action: string;
  relatedDocument: string;
  client: string;
  timestamp: string;
  result: string;
  approvalStatus: 'approved' | 'pending_approval' | 'rejected' | 'auto_logged' | 'changes_requested';
  step?: string | null;
  dataClass?: string | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  route: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  clientId?: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

/* ======================================================
   PHASE 2 & SHARED MULTI-ROLE PLATFORM MODELS
   ====================================================== */

export type UserAccountStatus = 'active' | 'suspended' | 'pending'; // pending = self sign-up waiting for the admin

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserAccountStatus;
  createdAt: string;
  lastLogin: string;
  clientId?: string;
  companyName?: string;
  accountantId?: string;
  password?: string;
  username?: string; // chosen at creation (defaults to one derived from the e-mail)
  initials?: string;
  avatarColor?: string;
  jobTitle?: string;
}

export type AccountantStatus = 'active' | 'on_leave' | 'inactive';

export interface AccountantProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  specialty: string;
  status: AccountantStatus;
  assignedClientIds: string[];
  pendingTasks: number;
  validationsCompleted: number;
  avgProcessingMinutes: number;
  accuracyScore: number;
  username?: string; // chosen at creation
  password?: string; // only sent to the server, never stored in the app
}

export type ClientCompanyStatus = 'active' | 'pending_onboarding' | 'suspended';

export interface ClientCompany {
  id: string;
  name: string;
  matriculeFiscal: string;
  taxRegime: string;
  rneNumber: string;
  legalStatus?: 'SARL' | 'SUARL' | 'SA' | 'Personne physique';
  sector: string;
  contactPerson: string;
  email: string;
  phone: string;
  address?: string;
  city: string;
  assignedAccountantId: string;
  status: ClientCompanyStatus;
  monthlyVolumeTnd: number;
  createdAt: string;
}

export type PermissionKey =
  | 'manage_users'
  | 'manage_accountants'
  | 'manage_clients'
  | 'upload_documents'
  | 'view_documents'
  | 'delete_documents'
  | 'create_requests'
  | 'process_requests'
  | 'approve_validations'
  | 'export_reports'
  | 'access_monitoring'
  | 'manage_system_settings';

export type RolePermissionsMap = Record<UserRole, Record<PermissionKey, boolean>>;

export type MonitoringEventCategory =
  | 'login'
  | 'upload'
  | 'ai_processing'
  | 'accountant_action'
  | 'client_request'
  | 'validation'
  | 'security';

export interface GlobalMonitoringEvent {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole | 'ai_agent';
  category: MonitoringEventCategory;
  action: string;
  target: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
  ipAddress?: string;
  meta?: Record<string, string | null>;
}

export interface SystemSettingsConfig {
  platformName: string;
  supportEmail: string;
  defaultCurrency: 'TND';
  defaultLanguage: Language;
  ocrConfidenceThreshold: number;
  aiAutoPreClassify: boolean;
  requireHumanValidation: boolean;
  emailNotifications: boolean;
  criticalAnomalyAlerts: boolean;
  auditRetentionYears: number;
  documentRetentionYears: number;
  mfaRequired: boolean;
  sessionTimeoutMinutes: number;
  allowClientSelfUpload: boolean;
}

/* ======================================================
   PHASE 4 — TUNISIAN ACCOUNTING WORKSPACE MODELS
   ====================================================== */

export type OnboardingDocType =
  | 'patente'
  | 'statuts'
  | 'cin_dirigeant'
  | 'contrat_location'
  | 'extrait_rne'
  | 'attestation_cnss';

export type OnboardingDocumentStatus = 'a_fournir' | 'recu' | 'a_verifier' | 'valide';

export interface OnboardingDocument {
  id: string;
  clientId: string;
  docType: OnboardingDocType;
  label: string;
  status: OnboardingDocumentStatus;
  fileName?: string;
  uploadedAt?: string;
  verifiedBy?: string;
}

export type RootFolderKey =
  | '01_juridique'
  | '02_comptabilite_mensuelle'
  | '03_retenues_source'
  | '04_declarations_fiscales'
  | '05_etats_financiers'
  | '06_dossier_social'
  | '07_correspondances';

export type MonthlySubCategory =
  | 'factures_achat'
  | 'factures_vente'
  | 'releves_bancaires'
  | 'pieces_justificatives'
  | 'retenues_source';

export interface ClientFolder {
  id: string;
  clientId: string;
  parentFolderKey: RootFolderKey;
  name: string;
  year?: number;
  month?: number;
  subCategory?: MonthlySubCategory;
  isCustom?: boolean;
  createdAt: string;
}

export interface ClientFileHistoryEvent {
  date: string;
  actor: string;
  action: string;
}

export interface ClientFile {
  id: string;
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
  uploadDate: string;
  uploadedBy: string;
  uploadedByRole: UserRole;
  status: DocumentStatus;
  amountTnd?: number;
  clientVisible: boolean;
  history: ClientFileHistoryEvent[];
}

export type MonthlyWorkflowStage = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface AccountingPeriod {
  id: string;
  clientId: string;
  year: number;
  month: number;
  monthLabel: string;
  workflowStage: MonthlyWorkflowStage;
  declarationStatus: 'non_demarree' | 'en_preparation' | 'prete' | 'deposee' | 'payee';
  paymentStatus: 'non_du' | 'en_attente' | 'paye';
  updatedAt: string;
  updatedBy: string;
}

export type TaxObligationType =
  | 'declaration_mensuelle'
  | 'acompte_provisionnel'
  | 'rs_achats'
  | 'rs_ventes'
  | 'etats_financiers'
  | 'impot_societes'
  | 'declaration_cnss'
  | 'declaration_employes';

export interface TaxObligation {
  type: TaxObligationType;
  labelFr: string;
  labelEn: string;
  labelAr: string;
  frequency: string;
  configurableNote: string;
}

export type AccountingTaskStatus =
  | 'a_preparer'
  | 'en_cours'
  | 'en_attente_documents'
  | 'pret_a_valider'
  | 'termine'
  | 'en_retard';

export interface AccountingTask {
  id: string;
  clientId: string;
  companyName: string;
  obligationType: TaxObligationType;
  obligationLabel: string;
  frequency: string;
  periodLabel: string;
  month: number;
  year: number;
  dueDate: string;
  assignedAccountantId: string;
  status: AccountingTaskStatus;
  priority: PriorityLevel;
  relatedDocumentIds: string[];
  relatedDocumentNames: string[];
  notes: string;
  createdAt: string;
}

/* ======================================================
   PHASE 5 — ADVANCED TUNISIAN INVOICING MODULE
   ====================================================== */

export type InvoicingDocType = 'invoice' | 'quote' | 'delivery_note' | 'credit_note';

export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'cancelled';

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'converted';

export type DeliveryNoteStatus = 'draft' | 'dispatched' | 'delivered' | 'invoiced';

export type CreditNoteStatus = 'draft' | 'issued' | 'applied';

export type PaymentMethod = 'especes' | 'virement' | 'cheque';

export interface CommercialCustomer {
  id: string;
  clientId: string;
  name: string;
  matriculeFiscal: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  contactName: string;
  createdAt: string;
}

export interface CommercialSupplier {
  id: string;
  clientId: string;
  name: string;
  matriculeFiscal: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  category: string;
  createdAt: string;
}

export interface CatalogProduct {
  id: string;
  clientId: string;
  sku: string;
  name: string;
  category: string;
  unitPriceHt: number;
  tvaRate: number;
  unit: string;
  type: 'product' | 'service';
  description: string;
  active: boolean;
}

export interface InvoiceLineItem {
  id: string;
  productId?: string;
  name: string;
  description: string;
  qty: number;
  unitPriceHt: number;
  discountPct: number;
  tvaRate: number;
}

export interface SalesInvoice {
  id: string;
  clientId: string;
  companyName: string;
  number: string;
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
  totalHt: number;
  totalTva: number;
  timbreFiscal: number;
  totalTtc: number;
  amountPaid: number;
  remainingBalance: number;
  linkedQuoteId?: string;
  linkedDeliveryNoteId?: string;
  linkedClientFileId?: string;
  accountantReviewed?: boolean;
  accountantNote?: string;
  notes?: string;
  createdAt: string;
}

export interface SalesQuote {
  id: string;
  clientId: string;
  number: string;
  status: QuoteStatus;
  issueDate: string;
  validUntil: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerMatriculeFiscal: string;
  items: InvoiceLineItem[];
  totalHt: number;
  totalTva: number;
  timbreFiscal: number;
  totalTtc: number;
  convertedToDeliveryNoteId?: string;
  convertedToInvoiceId?: string;
  notes?: string;
  createdAt: string;
}

export interface DeliveryNote {
  id: string;
  clientId: string;
  number: string;
  status: DeliveryNoteStatus;
  issueDate: string;
  deliveryAddress: string;
  customerId: string;
  customerName: string;
  customerMatriculeFiscal: string;
  items: InvoiceLineItem[];
  totalHt: number;
  totalTva: number;
  totalTtc: number;
  linkedQuoteId?: string;
  convertedToInvoiceId?: string;
  notes?: string;
  createdAt: string;
}

export interface CreditNote {
  id: string;
  clientId: string;
  number: string;
  status: CreditNoteStatus;
  issueDate: string;
  linkedInvoiceId: string;
  linkedInvoiceNumber: string;
  customerId: string;
  customerName: string;
  customerMatriculeFiscal: string;
  reason: string;
  items: InvoiceLineItem[];
  totalHt: number;
  totalTva: number;
  timbreFiscal: number;
  totalTtc: number;
  createdAt: string;
}

export interface InvoicePayment {
  id: string;
  clientId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  date: string;
  amountTnd: number;
  method: PaymentMethod;
  reference: string;
  notes?: string;
  createdAt: string;
}

export interface ClientInvoicingSettings {
  clientId: string;
  logoText: string;
  headerSubtitle: string;
  invoicePrefix: string;
  quotePrefix: string;
  deliveryPrefix: string;
  creditPrefix: string;
  nextInvoiceSeq: number;
  nextQuoteSeq: number;
  nextDeliverySeq: number;
  nextCreditSeq: number;
  defaultTimbreFiscal: number;
  availableVatRates: number[];
  defaultVatRate: number;
  defaultPaymentTerms: string;
  ribBankInfo: string;
  footerNote: string;
}
