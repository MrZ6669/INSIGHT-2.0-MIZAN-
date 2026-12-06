import type { Language } from '../types';

export interface TranslationDictionary {
  nav: {
    overview: string;
    clientFiles: string;
    calendar: string;
    aiAnalysis: string;
    reconciliation: string;
    anomalies: string;
    documents: string;
    requests: string;
    validation: string;
    reports: string;
    activityLogs: string;
    settings: string;
    logout: string;
    role: string;
    collapseSidebar: string;
    expandSidebar: string;
  };
  topbar: {
    searchPlaceholder: string;
    notifications: string;
    markAllRead: string;
    noResults: string;
    aiAssistant: string;
    profile: string;
  };
  login: {
    tagline: string;
    heroTitle: string;
    heroSubtitle: string;
    welcomeBack: string;
    signInSubtitle: string;
    email: string;
    password: string;
    rememberMe: string;
    forgotPassword: string;
    signIn: string;
    demoAccess: string;
    confidentiality: string;
    forgotModalTitle: string;
    forgotModalDesc: string;
    sendReset: string;
  };
  dashboard: {
    greeting: string;
    subtitle: string;
    kpiDocs: string;
    kpiReconciled: string;
    kpiAnomalies: string;
    kpiValidations: string;
    vsLastMonth: string;
    financialActivity: string;
    income: string;
    expenses: string;
    reconciliationProgress: string;
    matched: string;
    unmatched: string;
    potentialMatches: string;
    recentAiActivity: string;
    pendingActions: string;
    aiInsights: string;
    viewAll: string;
  };
  aiAnalysis: {
    title: string;
    subtitle: string;
    uploadTitle: string;
    uploadHint: string;
    uploadButton: string;
    uploadedFiles: string;
    documentPreview: string;
    extractedInfo: string;
    aiPanel: string;
    runAnalysis: string;
    analyzing: string;
    supplier: string;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    htAmount: string;
    vatAmount: string;
    timbre: string;
    ttcAmount: string;
    currency: string;
    taxId: string;
    confidenceScore: string;
    validity: string;
    missingInfo: string;
    inconsistencies: string;
    aiExplanation: string;
  };
  reconciliation: {
    title: string;
    subtitle: string;
    uploadStatement: string;
    uploadInvoices: string;
    matchedCard: string;
    unmatchedCard: string;
    pendingCard: string;
    aiMatchingPanel: string;
    suggestedInvoice: string;
    matchingScore: string;
    amountComparison: string;
    dateComparison: string;
    supplierComparison: string;
    explanation: string;
    confirmMatch: string;
    rejectSuggestion: string;
    markReviewed: string;
    openDetails: string;
    statusMatched: string;
    statusPotential: string;
    statusUnmatched: string;
  };
  anomalies: {
    title: string;
    subtitle: string;
    total: string;
    critical: string;
    warnings: string;
    resolved: string;
    investigationTitle: string;
    description: string;
    relatedDocs: string;
    relatedTx: string;
    detectedValues: string;
    expectedValues: string;
    aiExplanation: string;
    recommendedAction: string;
    generateReport: string;
    markResolved: string;
  };
  documents: {
    title: string;
    subtitle: string;
    uploadDoc: string;
    searchPlaceholder: string;
    allTypes: string;
    allClients: string;
    allStatuses: string;
    gridView: string;
    listView: string;
    preview: string;
    download: string;
    delete: string;
    confirmDeleteTitle: string;
    confirmDeleteDesc: string;
    cancel: string;
    confirm: string;
  };
  requests: {
    title: string;
    subtitle: string;
    originalMessage: string;
    aiInterpretation: string;
    requiredDocs: string;
    receivedDocs: string;
    missingDocs: string;
    suggestedResponse: string;
    draftMissingBtn: string;
    sendDraftBtn: string;
  };
  validation: {
    title: string;
    subtitle: string;
    humanInLoopNotice: string;
    aiRecommendation: string;
    evidenceUsed: string;
    extractedData: string;
    explanation: string;
    potentialRisks: string;
    approve: string;
    reject: string;
    requestChanges: string;
  };
  reports: {
    title: string;
    subtitle: string;
    exportCsv: string;
    exportExcel: string;
    monthlyActivity: string;
    reconciliationRate: string;
    anomalyDistribution: string;
    docStats: string;
    aiPerformance: string;
  };
  logs: {
    title: string;
    subtitle: string;
    actor: string;
    action: string;
    document: string;
    timestamp: string;
    result: string;
    approvalStatus: string;
  };
  common: {
    all: string;
    search: string;
    status: string;
    priority: string;
    client: string;
    date: string;
    amount: string;
    actions: string;
    close: string;
    save: string;
  };
  adminNav: {
    overview: string;
    users: string;
    accountants: string;
    clients: string;
    roles: string;
    monitoring: string;
    settings: string;
  };
  clientNav: {
    overview: string;
    requests: string;
    newRequest: string;
    documents: string;
    missingDocuments: string;
    tracking: string;
    messages: string;
    obligations: string;
    invoicing: string;
    profile: string;
    settings: string;
  };
  roleAuth: {
    demoSectionTitle: string;
    demoDisclaimer: string;
    roleAdmin: string;
    roleAccountant: string;
    roleClient: string;
    signInAs: string;
  };
  adminPages: {
    overviewTitle: string;
    overviewSubtitle: string;
    totalClients: string;
    activeAccountants: string;
    totalUsers: string;
    aiDocsProcessed: string;
    pendingValidations: string;
    platformActivity: string;
    recentClients: string;
    recentAccountantActivity: string;
    systemAlerts: string;
    usersTitle: string;
    usersSubtitle: string;
    addUser: string;
    accountantsTitle: string;
    accountantsSubtitle: string;
    addAccountant: string;
    clientsTitle: string;
    clientsSubtitle: string;
    addClient: string;
    rolesTitle: string;
    rolesSubtitle: string;
    monitoringTitle: string;
    monitoringSubtitle: string;
    settingsTitle: string;
    settingsSubtitle: string;
  };
  clientPages: {
    dashboardSubtitle: string;
    totalRequests: string;
    inProgressRequests: string;
    waitingDocsRequests: string;
    completedRequests: string;
    newRequestBtn: string;
    myRequestsTitle: string;
    myRequestsSubtitle: string;
    newRequestTitle: string;
    newRequestSubtitle: string;
    myDocsTitle: string;
    myDocsSubtitle: string;
    missingDocsTitle: string;
    missingDocsSubtitle: string;
    trackingTitle: string;
    trackingSubtitle: string;
    messagesTitle: string;
    messagesSubtitle: string;
    profileTitle: string;
    profileSubtitle: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  fr: {
    nav: {
      overview: "Vue d'ensemble",
      clientFiles: 'Dossiers Clients',
      calendar: 'Calendrier Fiscal & Social',
      aiAnalysis: 'Analyse IA',
      reconciliation: 'Rapprochement bancaire',
      anomalies: 'Détection des anomalies',
      documents: 'Documents',
      requests: 'Demandes clients',
      validation: 'Centre de validation',
      reports: 'Rapports',
      activityLogs: "Journal d'activité",
      settings: 'Paramètres',
      logout: 'Déconnexion',
      role: 'Expert-Comptable Senior',
      collapseSidebar: 'Réduire le menu',
      expandSidebar: 'Développer le menu',
    },
    topbar: {
      searchPlaceholder: 'Rechercher une facture, transaction, anomalie, client...',
      notifications: 'Notifications',
      markAllRead: 'Tout marquer comme lu',
      noResults: 'Aucun résultat trouvé',
      aiAssistant: 'Copilote IA',
      profile: 'Mon profil',
    },
    login: {
      tagline: 'Smart Accounting. Clear Decisions.',
      heroTitle: 'Automatisez la comptabilité de votre cabinet avec des agents IA spécialisés.',
      heroSubtitle:
        'Extraction OCR de factures tunisiennes, rapprochement bancaire intelligent, détection de doublons et validation humaine sécurisée.',
      welcomeBack: 'Connexion au cabinet',
      signInSubtitle: 'Accédez à votre espace ComptaFlow AI',
      email: 'Adresse e-mail professionnelle',
      password: 'Mot de passe',
      rememberMe: 'Se souvenir de moi',
      forgotPassword: 'Mot de passe oublié ?',
      signIn: 'Se connecter',
      demoAccess: 'Accès démo instantané',
      confidentiality: 'Vos données financières restent confidentielles.',
      forgotModalTitle: 'Réinitialisation du mot de passe',
      forgotModalDesc:
        'Saisissez votre adresse e-mail professionnelle pour recevoir un lien sécurisé de réinitialisation.',
      sendReset: 'Envoyer le lien',
    },
    dashboard: {
      greeting: 'Bonjour Sarah 👋',
      subtitle: "Voici l'activité de votre cabinet aujourd'hui.",
      kpiDocs: 'Documents analysés',
      kpiReconciled: 'Transactions rapprochées',
      kpiAnomalies: 'Anomalies détectées',
      kpiValidations: 'Validations en attente',
      vsLastMonth: 'vs mois dernier',
      financialActivity: 'Activité financière mensuelle (TND)',
      income: 'Encaissements',
      expenses: 'Décaissements',
      reconciliationProgress: 'Avancement du rapprochement',
      matched: 'Rapprochées',
      unmatched: 'Non rapprochées',
      potentialMatches: 'Correspondances potentielles',
      recentAiActivity: 'Activité récente des agents IA',
      pendingActions: 'Actions en attente',
      aiInsights: 'Observations IA',
      viewAll: 'Tout voir',
    },
    aiAnalysis: {
      title: 'Analyse intelligente',
      subtitle: 'Extraction et contrôle fiscal automatisés par Document Agent & Detective Agent',
      uploadTitle: 'Déposez vos pièces comptables ici',
      uploadHint: 'Formats supportés : PDF, PNG, JPG, CSV (max. 25 Mo)',
      uploadButton: 'Importer un document',
      uploadedFiles: 'Fichiers importés',
      documentPreview: 'Aperçu du document',
      extractedInfo: 'Données financières extraites',
      aiPanel: "Rapport d'analyse IA",
      runAnalysis: "Lancer l'analyse IA",
      analyzing: 'Analyse en cours...',
      supplier: 'Fournisseur',
      invoiceNumber: 'Numéro de facture',
      invoiceDate: 'Date de facture',
      dueDate: "Date d'échéance",
      htAmount: 'Montant HT',
      vatAmount: 'Montant TVA',
      timbre: 'Timbre fiscal',
      ttcAmount: 'Montant TTC',
      currency: 'Devise',
      taxId: 'Matricule fiscal',
      confidenceScore: 'Score de confiance',
      validity: 'Validité du document',
      missingInfo: 'Informations manquantes',
      inconsistencies: 'Incohérences détectées',
      aiExplanation: "Explication de l'agent IA",
    },
    reconciliation: {
      title: 'Rapprochement bancaire',
      subtitle: 'Appariement intelligent relevés bancaires & factures par Reconciliation Agent',
      uploadStatement: 'Importer relevé bancaire',
      uploadInvoices: 'Importer factures',
      matchedCard: 'Transactions rapprochées',
      unmatchedCard: 'Non rapprochées',
      pendingCard: 'À vérifier (suggestions IA)',
      aiMatchingPanel: 'Suggestion IA — Reconciliation Agent',
      suggestedInvoice: 'Facture suggérée',
      matchingScore: 'Score de correspondance',
      amountComparison: 'Comparaison montant',
      dateComparison: 'Comparaison date',
      supplierComparison: 'Correspondance fournisseur',
      explanation: 'Justification du rapprochement',
      confirmMatch: 'Confirmer le rapprochement',
      rejectSuggestion: 'Rejeter',
      markReviewed: 'Marquer vérifié',
      openDetails: 'Détails',
      statusMatched: 'Rapprochée',
      statusPotential: 'Correspondance potentielle',
      statusUnmatched: 'Non rapprochée',
    },
    anomalies: {
      title: 'Détection des anomalies',
      subtitle: 'Audit financier continu et explicable par Detective Agent',
      total: 'Total anomalies',
      critical: 'Anomalies critiques',
      warnings: 'Avertissements',
      resolved: 'Anomalies résolues',
      investigationTitle: "Dossier d'investigation IA",
      description: "Description de l'anomalie",
      relatedDocs: 'Documents associés',
      relatedTx: 'Transactions associées',
      detectedValues: 'Valeurs détectées',
      expectedValues: 'Valeurs attendues',
      aiExplanation: 'Pourquoi cette alerte a été déclenchée',
      recommendedAction: 'Prochaine action recommandée',
      generateReport: "Générer le rapport d'investigation",
      markResolved: 'Marquer comme résolue',
    },
    documents: {
      title: 'Documents',
      subtitle: 'Coffres numériques classés par client, nature fiscale et statut IA',
      uploadDoc: 'Ajouter des documents',
      searchPlaceholder: 'Rechercher par fichier, client ou matricule...',
      allTypes: 'Toutes catégories',
      allClients: 'Tous les clients',
      allStatuses: 'Tous les statuts',
      gridView: 'Grille',
      listView: 'Liste',
      preview: 'Aperçu',
      download: 'Télécharger',
      delete: 'Supprimer',
      confirmDeleteTitle: 'Confirmer la suppression',
      confirmDeleteDesc: 'Voulez-vous vraiment supprimer ce document de la piste d’audit ?',
      cancel: 'Annuler',
      confirm: 'Supprimer',
    },
    requests: {
      title: 'Demandes clients',
      subtitle: 'Boîte de réception intelligente pilotée par Assistant Agent',
      originalMessage: 'Message original du client',
      aiInterpretation: "Interprétation d'Assistant Agent",
      requiredDocs: 'Pièces justificatives requises',
      receivedDocs: 'Documents reçus',
      missingDocs: 'Documents manquants',
      suggestedResponse: 'Réponse suggérée',
      draftMissingBtn: 'Rédiger relance pièces manquantes',
      sendDraftBtn: 'Envoyer la demande au client',
    },
    validation: {
      title: 'Centre de validation',
      subtitle: 'Contrôle humain obligatoire avant toute écriture ou action sensible',
      humanInLoopNotice:
        "Gouvernance stricte : aucune écriture comptable, rejet ou rapprochement critique n'est exécuté sans votre approbation explicite.",
      aiRecommendation: 'Recommandation IA',
      evidenceUsed: 'Preuves utilisées',
      extractedData: 'Données extraites',
      explanation: 'Explication détaillée',
      potentialRisks: 'Risques potentiels identifiés',
      approve: 'Approuver',
      reject: 'Rejeter',
      requestChanges: 'Demander des modifications',
    },
    reports: {
      title: 'Rapports et statistiques',
      subtitle: 'Performance financière des dossiers clients et efficacité des agents IA',
      exportCsv: 'Exporter CSV',
      exportExcel: 'Exporter Excel',
      monthlyActivity: 'Activité financière mensuelle',
      reconciliationRate: 'Taux de succès du rapprochement',
      anomalyDistribution: 'Répartition des anomalies',
      docStats: 'Volume de documents traités',
      aiPerformance: 'Indicateurs de performance IA',
    },
    logs: {
      title: "Journal d'activité",
      subtitle: 'Piste d’audit chronologique des actions IA et validations humaines',
      actor: 'Utilisateur / Agent IA',
      action: 'Action effectuée',
      document: 'Document lié',
      timestamp: 'Date et heure',
      result: 'Résultat',
      approvalStatus: "Statut d'approbation",
    },
    common: {
      all: 'Tout',
      search: 'Rechercher',
      status: 'Statut',
      priority: 'Priorité',
      client: 'Client',
      date: 'Date',
      amount: 'Montant',
      actions: 'Actions',
      close: 'Fermer',
      save: 'Enregistrer',
    },
    adminNav: {
      overview: "Vue d'ensemble Admin",
      users: 'Utilisateurs',
      accountants: 'Comptables',
      clients: 'Entreprises clientes',
      roles: 'Rôles & Permissions',
      monitoring: 'Supervision globale',
      settings: 'Paramètres système',
    },
    clientNav: {
      overview: 'Tableau de bord',
      requests: 'Mes demandes',
      newRequest: 'Nouvelle demande',
      documents: 'Mes documents',
      missingDocuments: 'Pièces manquantes',
      tracking: 'Suivi des demandes',
      messages: 'Messages',
      obligations: 'Mes obligations et documents',
      invoicing: 'Facturation',
      profile: 'Mon profil',
      settings: 'Mon profil',
    },
    roleAuth: {
      demoSectionTitle: 'Accès démo par rôle (authentification simulée)',
      demoDisclaimer: 'Comptes de démonstration frontend uniquement — authentification simulée.',
      roleAdmin: 'Admin',
      roleAccountant: 'Comptable',
      roleClient: 'Client',
      signInAs: 'Se connecter en tant que',
    },
    adminPages: {
      overviewTitle: 'Administration de la plateforme',
      overviewSubtitle:
        'Supervision globale des clients, comptables, utilisateurs et traitements IA',
      totalClients: 'Entreprises clientes',
      activeAccountants: 'Comptables actifs',
      totalUsers: 'Utilisateurs plateforme',
      aiDocsProcessed: 'Documents analysés IA',
      pendingValidations: 'Validations en attente',
      platformActivity: 'Activité de la plateforme',
      recentClients: 'Entreprises récemment enregistrées',
      recentAccountantActivity: 'Activité récente des comptables',
      systemAlerts: 'Alertes système & sécurité',
      usersTitle: 'Gestion des utilisateurs',
      usersSubtitle: 'Création, attribution des rôles et contrôle des accès plateforme',
      addUser: 'Nouvel utilisateur',
      accountantsTitle: 'Gestion des comptables',
      accountantsSubtitle:
        'Annuaire du cabinet, charge de travail, performance et affectation des clients',
      addAccountant: 'Ajouter un comptable',
      clientsTitle: 'Gestion des entreprises clientes',
      clientsSubtitle:
        'Référentiel fiscal tunisien (Matricule Fiscal, RNE) et affectation comptable',
      addClient: 'Nouvelle entreprise',
      rolesTitle: 'Rôles & Permissions (RBAC)',
      rolesSubtitle:
        'Matrice interactive de gouvernance des accès par rôle sur ComptaFlow AI',
      monitoringTitle: 'Supervision globale & Audit',
      monitoringSubtitle:
        'Journal multi-rôles des connexions, imports, événements IA et sécurité',
      settingsTitle: 'Paramètres système de la plateforme',
      settingsSubtitle:
        'Configuration globale distincte des paramètres de cabinet du portail Comptable',
    },
    clientPages: {
      dashboardSubtitle: 'Suivez vos dossiers comptables, pièces demandées et échanges avec votre cabinet.',
      totalRequests: 'Total demandes',
      inProgressRequests: 'Demandes en cours',
      waitingDocsRequests: 'En attente de pièces',
      completedRequests: 'Demandes clôturées',
      newRequestBtn: 'Nouvelle demande',
      myRequestsTitle: 'Mes demandes comptables',
      myRequestsSubtitle: 'Consultez l’historique de vos demandes et les pièces associées',
      newRequestTitle: 'Nouvelle demande comptable',
      newRequestSubtitle: 'Soumettez une demande guidée avec vos justificatifs en 4 étapes',
      myDocsTitle: 'Mes documents',
      myDocsSubtitle: 'Déposez et consultez les pièces comptables de votre entreprise',
      missingDocsTitle: 'Documents manquants demandés',
      missingDocsSubtitle: 'Pièces justificatives demandées par votre expert-comptable',
      trackingTitle: 'Suivi détaillé des demandes',
      trackingSubtitle: 'Visualisez chaque étape de traitement de vos dossiers en toute transparence',
      messagesTitle: 'Messagerie avec votre comptable',
      messagesSubtitle: 'Échangez directement avec votre expert-comptable assigné',
      profileTitle: 'Profil de mon entreprise',
      profileSubtitle: 'Identifiants fiscaux protégés et coordonnées de contact',
    },
  },
  en: {
    nav: {
      overview: 'Overview',
      clientFiles: 'Client Folders',
      calendar: 'Tax & Social Calendar',
      aiAnalysis: 'AI Analysis',
      reconciliation: 'Bank Reconciliation',
      anomalies: 'Anomaly Detection',
      documents: 'Documents',
      requests: 'Client Requests',
      validation: 'Validation Center',
      reports: 'Reports',
      activityLogs: 'Activity Logs',
      settings: 'Settings',
      logout: 'Log out',
      role: 'Senior Accountant',
      collapseSidebar: 'Collapse sidebar',
      expandSidebar: 'Expand sidebar',
    },
    topbar: {
      searchPlaceholder: 'Search invoice, transaction, anomaly, client...',
      notifications: 'Notifications',
      markAllRead: 'Mark all as read',
      noResults: 'No results found',
      aiAssistant: 'AI Copilot',
      profile: 'My Profile',
    },
    login: {
      tagline: 'Smart Accounting. Clear Decisions.',
      heroTitle: 'Automate your accounting firm with specialized AI agents.',
      heroSubtitle:
        'Tunisian invoice OCR extraction, intelligent bank reconciliation, duplicate detection, and secure human-in-the-loop validation.',
      welcomeBack: 'Firm Sign In',
      signInSubtitle: 'Access your ComptaFlow AI workspace',
      email: 'Work email address',
      password: 'Password',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot password?',
      signIn: 'Sign in',
      demoAccess: 'Instant Demo Access',
      confidentiality: 'Your financial data remains confidential.',
      forgotModalTitle: 'Reset Password',
      forgotModalDesc: 'Enter your professional email address to receive a secure password reset link.',
      sendReset: 'Send reset link',
    },
    dashboard: {
      greeting: 'Good morning Sarah 👋',
      subtitle: "Here is your accounting firm's activity today.",
      kpiDocs: 'Documents Analyzed',
      kpiReconciled: 'Transactions Reconciled',
      kpiAnomalies: 'Anomalies Detected',
      kpiValidations: 'Pending Validations',
      vsLastMonth: 'vs last month',
      financialActivity: 'Monthly Financial Activity (TND)',
      income: 'Income',
      expenses: 'Expenses',
      reconciliationProgress: 'Reconciliation Progress',
      matched: 'Matched',
      unmatched: 'Unmatched',
      potentialMatches: 'Potential matches',
      recentAiActivity: 'Recent AI Activity',
      pendingActions: 'Pending Actions',
      aiInsights: 'AI Insights',
      viewAll: 'View all',
    },
    aiAnalysis: {
      title: 'AI Analysis',
      subtitle: 'Automated OCR extraction & tax verification by Document Agent & Detective Agent',
      uploadTitle: 'Drop your financial documents here',
      uploadHint: 'Supported formats: PDF, PNG, JPG, CSV (max 25 MB)',
      uploadButton: 'Upload document',
      uploadedFiles: 'Uploaded Files',
      documentPreview: 'Document Preview',
      extractedInfo: 'Extracted Financial Data',
      aiPanel: 'AI Analysis Panel',
      runAnalysis: 'Run AI Analysis',
      analyzing: 'Analyzing...',
      supplier: 'Supplier name',
      invoiceNumber: 'Invoice number',
      invoiceDate: 'Invoice date',
      dueDate: 'Due date',
      htAmount: 'HT amount',
      vatAmount: 'VAT amount',
      timbre: 'Stamp duty',
      ttcAmount: 'TTC amount',
      currency: 'Currency',
      taxId: 'Tax ID (Matricule)',
      confidenceScore: 'Confidence score',
      validity: 'Document validity',
      missingInfo: 'Missing information',
      inconsistencies: 'Detected inconsistencies',
      aiExplanation: 'AI explanation',
    },
    reconciliation: {
      title: 'Bank Reconciliation',
      subtitle: 'Intelligent statement & invoice matching powered by Reconciliation Agent',
      uploadStatement: 'Upload bank statement',
      uploadInvoices: 'Upload invoices',
      matchedCard: 'Matched transactions',
      unmatchedCard: 'Unmatched',
      pendingCard: 'Potential matches',
      aiMatchingPanel: 'AI Suggestion — Reconciliation Agent',
      suggestedInvoice: 'Suggested invoice',
      matchingScore: 'Matching score',
      amountComparison: 'Amount comparison',
      dateComparison: 'Date comparison',
      supplierComparison: 'Supplier comparison',
      explanation: 'Match explanation',
      confirmMatch: 'Confirm match',
      rejectSuggestion: 'Reject',
      markReviewed: 'Mark as reviewed',
      openDetails: 'Details',
      statusMatched: 'Matched',
      statusPotential: 'Potential match',
      statusUnmatched: 'Unmatched',
    },
    anomalies: {
      title: 'Anomaly Detection',
      subtitle: 'Explainable continuous financial auditing by Detective Agent',
      total: 'Total anomalies',
      critical: 'Critical anomalies',
      warnings: 'Warnings',
      resolved: 'Resolved anomalies',
      investigationTitle: 'AI Investigation Dossier',
      description: 'Anomaly description',
      relatedDocs: 'Related documents',
      relatedTx: 'Related transactions',
      detectedValues: 'Detected values',
      expectedValues: 'Expected values',
      aiExplanation: 'AI explanation',
      recommendedAction: 'Recommended next action',
      generateReport: 'Generate investigation report',
      markResolved: 'Mark as resolved',
    },
    documents: {
      title: 'Documents',
      subtitle: 'Digital archive organized by client, tax type, and AI status',
      uploadDoc: 'Upload documents',
      searchPlaceholder: 'Search by file name, client, or Tax ID...',
      allTypes: 'All categories',
      allClients: 'All clients',
      allStatuses: 'All statuses',
      gridView: 'Grid',
      listView: 'List',
      preview: 'Preview',
      download: 'Download',
      delete: 'Delete',
      confirmDeleteTitle: 'Confirm deletion',
      confirmDeleteDesc: 'Are you sure you want to delete this document from the audit archive?',
      cancel: 'Cancel',
      confirm: 'Delete',
    },
    requests: {
      title: 'Client Requests',
      subtitle: 'Smart accounting inbox triaged by Assistant Agent',
      originalMessage: 'Original client message',
      aiInterpretation: 'Assistant Agent interpretation',
      requiredDocs: 'Required supporting documents',
      receivedDocs: 'Documents received',
      missingDocs: 'Missing documents',
      suggestedResponse: 'Suggested response',
      draftMissingBtn: 'Draft missing documents request',
      sendDraftBtn: 'Send request to client',
    },
    validation: {
      title: 'Validation Center',
      subtitle: 'Mandatory human accountant approval before executing sensitive actions',
      humanInLoopNotice:
        'Strict governance: no accounting entry, critical match, or anomaly dismissal executes without explicit accountant sign-off.',
      aiRecommendation: 'AI-generated recommendation',
      evidenceUsed: 'Evidence used',
      extractedData: 'Extracted data',
      explanation: 'Explanation',
      potentialRisks: 'Potential risks',
      approve: 'Approve',
      reject: 'Reject',
      requestChanges: 'Request modifications',
    },
    reports: {
      title: 'Reports & Analytics',
      subtitle: 'Client financial performance and specialized AI agent metrics',
      exportCsv: 'Export CSV',
      exportExcel: 'Export Excel',
      monthlyActivity: 'Monthly financial activity',
      reconciliationRate: 'Reconciliation success rate',
      anomalyDistribution: 'Anomaly distribution',
      docStats: 'Document processing statistics',
      aiPerformance: 'AI performance indicators',
    },
    logs: {
      title: 'Activity Logs',
      subtitle: 'Chronological audit trail of AI agent actions and human approvals',
      actor: 'User or AI Agent',
      action: 'Action performed',
      document: 'Related document',
      timestamp: 'Date & time',
      result: 'Result',
      approvalStatus: 'Approval status',
    },
    common: {
      all: 'All',
      search: 'Search',
      status: 'Status',
      priority: 'Priority',
      client: 'Client',
      date: 'Date',
      amount: 'Amount',
      actions: 'Actions',
      close: 'Close',
      save: 'Save',
    },
    adminNav: {
      overview: 'Admin Overview',
      users: 'User Management',
      accountants: 'Accountants',
      clients: 'Clients',
      roles: 'Roles & Permissions',
      monitoring: 'Global Monitoring',
      settings: 'System Settings',
    },
    clientNav: {
      overview: 'Dashboard',
      requests: 'My Requests',
      newRequest: 'New Request',
      documents: 'My Documents',
      missingDocuments: 'Missing Documents',
      tracking: 'Request Tracking',
      messages: 'Messages',
      obligations: 'Obligations & Documents',
      invoicing: 'Invoicing',
      profile: 'My Profile',
      settings: 'My Profile',
    },
    roleAuth: {
      demoSectionTitle: 'Role-based demo access (simulated auth)',
      demoDisclaimer: 'Frontend demo accounts only — simulated authentication.',
      roleAdmin: 'Admin',
      roleAccountant: 'Accountant',
      roleClient: 'Client',
      signInAs: 'Sign in as',
    },
    adminPages: {
      overviewTitle: 'Platform Administration',
      overviewSubtitle:
        'Global oversight of client companies, accountants, users, and AI processing',
      totalClients: 'Registered clients',
      activeAccountants: 'Active accountants',
      totalUsers: 'Platform users',
      aiDocsProcessed: 'AI docs processed',
      pendingValidations: 'Pending validations',
      platformActivity: 'Platform Activity',
      recentClients: 'Recently Registered Clients',
      recentAccountantActivity: 'Recent Accountant Activity',
      systemAlerts: 'System Alerts & Notifications',
      usersTitle: 'User Management',
      usersSubtitle: 'Create accounts, assign roles, and activate or suspend platform access',
      addUser: 'New user',
      accountantsTitle: 'Accountant Management',
      accountantsSubtitle:
        'Accountant roster, workload metrics, performance, and client portfolio assignment',
      addAccountant: 'Add accountant',
      clientsTitle: 'Client Company Management',
      clientsSubtitle:
        'Tunisian company directory (Matricule Fiscal, RNE) and accountant assignment',
      addClient: 'New company',
      rolesTitle: 'Roles & Permissions (RBAC)',
      rolesSubtitle:
        'Interactive role-based permission matrix across Admin, Accountant, and Client',
      monitoringTitle: 'Global Activity Monitoring',
      monitoringSubtitle:
        'Cross-role audit stream of logins, uploads, AI events, validations, and security alerts',
      settingsTitle: 'Platform System Settings',
      settingsSubtitle:
        'Platform-wide configuration distinct from Accountant firm settings',
    },
    clientPages: {
      dashboardSubtitle: 'Track your accounting requests, requested documents, and messages with your accountant.',
      totalRequests: 'Total requests',
      inProgressRequests: 'In progress',
      waitingDocsRequests: 'Waiting for documents',
      completedRequests: 'Completed requests',
      newRequestBtn: 'New request',
      myRequestsTitle: 'My Accounting Requests',
      myRequestsSubtitle: 'Browse all company requests, statuses, and attached files',
      newRequestTitle: 'Submit a New Request',
      newRequestSubtitle: 'Guided 4-step accounting request and document upload',
      myDocsTitle: 'My Documents',
      myDocsSubtitle: 'Upload, filter, preview, and download your company documents',
      missingDocsTitle: 'Missing Documents Requested',
      missingDocsSubtitle: 'Supporting files requested by your assigned accountant',
      trackingTitle: 'Request Lifecycle Tracking',
      trackingSubtitle: 'Transparent step-by-step progress of your accounting requests',
      messagesTitle: 'Messages with Accountant',
      messagesSubtitle: 'Direct conversation and file sharing with your assigned accountant',
      profileTitle: 'Company Profile',
      profileSubtitle: 'Contact details and protected fiscal registration identifiers',
    },
  },
  ar: {
    nav: {
      overview: 'نظرة عامة',
      clientFiles: 'ملفات الحرفاء',
      calendar: 'الرزنامة الجبائية والاجتماعية',
      aiAnalysis: 'التحليل الذكي',
      reconciliation: 'المطابقة البنكية',
      anomalies: 'كشف الشذوذ',
      documents: 'الوثائق',
      requests: 'طلبات الحرفاء',
      validation: 'مركز المصادقة',
      reports: 'التقارير والإحصائيات',
      activityLogs: 'سجل النشاط',
      settings: 'الإعدادات',
      logout: 'تسجيل الخروج',
      role: 'محاسبة خبيرة أولى',
      collapseSidebar: 'طي القائمة',
      expandSidebar: 'توسيع القائمة',
    },
    topbar: {
      searchPlaceholder: 'ابحث عن فاتورة، معاملة، تنبيه، حريف...',
      notifications: 'الإشعارات',
      markAllRead: 'تحديد الكل كمقروء',
      noResults: 'لا توجد نتائج مطابقة',
      aiAssistant: 'المساعد الذكي',
      profile: 'ملفي الشخصي',
    },
    login: {
      tagline: 'Smart Accounting. Clear Decisions.',
      heroTitle: 'أتمتة أعمال مكتب المحاسبة عبر وكلاء ذكاء اصطناعي متخصصين.',
      heroSubtitle:
        'استخراج بيانات الفواتير التونسية، المطابقة البنكية الذكية، كشف الفواتير المكررة والمصادقة البشرية المؤمنة.',
      welcomeBack: 'تسجيل الدخول إلى المكتب',
      signInSubtitle: 'ادخل إلى مساحة عمل ComptaFlow AI',
      email: 'البريد الإلكتروني المهني',
      password: 'كلمة المرور',
      rememberMe: 'تذكرني',
      forgotPassword: 'هل نسيت كلمة المرور؟',
      signIn: 'تسجيل الدخول',
      demoAccess: 'دخول تجريبي فوري',
      confidentiality: 'تبقى بياناتكم المالية سرية ومحمية.',
      forgotModalTitle: 'إعادة تعيين كلمة المرور',
      forgotModalDesc: 'أدخل بريدك الإلكتروني المهني لاستلام رابط إعادة التعيين الآمن.',
      sendReset: 'إرسال الرابط',
    },
    dashboard: {
      greeting: 'صباح الخير سارة 👋',
      subtitle: 'إليك نشاط مكتبك المحاسبي لهذا اليوم.',
      kpiDocs: 'الوثائق المحللة',
      kpiReconciled: 'المعاملات المطابقة',
      kpiAnomalies: 'الشذوذات المكتشفة',
      kpiValidations: 'بانتظار المصادقة',
      vsLastMonth: 'مقارنة بالشهر الماضي',
      financialActivity: 'النشاط المالي الشهري (د.ت)',
      income: 'المداخيل',
      expenses: 'المصاريف',
      reconciliationProgress: 'تقدم المطابقة البنكية',
      matched: 'مطابقة',
      unmatched: 'غير مطابقة',
      potentialMatches: 'تطابقات محتملة',
      recentAiActivity: 'النشاط الأخير لوكلاء الذكاء الاصطناعي',
      pendingActions: 'إجراءات معلقة',
      aiInsights: 'ملاحظات الذكاء الاصطناعي',
      viewAll: 'عرض الكل',
    },
    aiAnalysis: {
      title: 'التحليل الذكي',
      subtitle: 'استخراج وتحقق ضريبي آلي عبر Document Agent و Detective Agent',
      uploadTitle: 'اسحب وأفلت الوثائق المحاسبية هنا',
      uploadHint: 'الصيغ المدعومة: PDF، PNG، JPG، CSV',
      uploadButton: 'رفع وثيقة',
      uploadedFiles: 'الملفات المرفوعة',
      documentPreview: 'معاينة الوثيقة',
      extractedInfo: 'البيانات المالية المستخرجة',
      aiPanel: 'لوحة تحليل الذكاء الاصطناعي',
      runAnalysis: 'تشغيل التحليل الذكي',
      analyzing: 'جاري التحليل...',
      supplier: 'المزود',
      invoiceNumber: 'رقم الفاتورة',
      invoiceDate: 'تاريخ الفاتورة',
      dueDate: 'تاريخ الاستحقاق',
      htAmount: 'المبلغ دون أداء',
      vatAmount: 'الأداء على القيمة المضافة',
      timbre: 'الطابع الجبائي',
      ttcAmount: 'المبلغ الإجمالي',
      currency: 'العملة',
      taxId: 'المعرف الجبائي',
      confidenceScore: 'درجة الثقة',
      validity: 'صلاحية الوثيقة',
      missingInfo: 'بيانات ناقصة',
      inconsistencies: 'تناقضات مكتشفة',
      aiExplanation: 'تفسير وكيل الذكاء الاصطناعي',
    },
    reconciliation: {
      title: 'المطابقة البنكية',
      subtitle: 'مطابقة الكشوفات البنكية والفواتير عبر Reconciliation Agent',
      uploadStatement: 'رفع كشف بنكي',
      uploadInvoices: 'رفع فواتير',
      matchedCard: 'معاملات مطابقة',
      unmatchedCard: 'غير مطابقة',
      pendingCard: 'تطابقات محتملة',
      aiMatchingPanel: 'اقتراح الذكاء الاصطناعي — Reconciliation Agent',
      suggestedInvoice: 'الفاتورة المقترحة',
      matchingScore: 'نسبة التطابق',
      amountComparison: 'مقارنة المبلغ',
      dateComparison: 'مقارنة التاريخ',
      supplierComparison: 'تطابق المزود',
      explanation: 'تفسير التطابق المقترح',
      confirmMatch: 'تأكيد المطابقة',
      rejectSuggestion: 'رفض الاقتراح',
      markReviewed: 'تحديد كمراجع',
      openDetails: 'التفاصيل',
      statusMatched: 'مطابقة',
      statusPotential: 'تطابق محتمل',
      statusUnmatched: 'غير مطابقة',
    },
    anomalies: {
      title: 'كشف الشذوذ',
      subtitle: 'تدقيق مالي مستمر وقابل للتفسير عبر Detective Agent',
      total: 'إجمالي الشذوذات',
      critical: 'شذوذات حرجة',
      warnings: 'تحذيرات',
      resolved: 'تمت معالجتها',
      investigationTitle: 'ملف التحقيق الذكي',
      description: 'وصف الشذوذ',
      relatedDocs: 'الوثائق المرتبطة',
      relatedTx: 'المعاملات المرتبطة',
      detectedValues: 'القيم المكتشفة',
      expectedValues: 'القيم المتوقعة',
      aiExplanation: 'تفسير الذكاء الاصطناعي',
      recommendedAction: 'الإجراء الموصى به',
      generateReport: 'إنشاء تقرير التحقيق',
      markResolved: 'تحديد كمحلول',
    },
    documents: {
      title: 'الوثائق',
      subtitle: 'أرشيف رقمي منظم حسب الحريف، الصنف وحالة التحليل',
      uploadDoc: 'رفع وثائق',
      searchPlaceholder: 'ابحث باسم الملف أو الحريف...',
      allTypes: 'كل الأصناف',
      allClients: 'كل الحرفاء',
      allStatuses: 'كل الحالات',
      gridView: 'شبكة',
      listView: 'قائمة',
      preview: 'معاينة',
      download: 'تحميل',
      delete: 'حذف',
      confirmDeleteTitle: 'تأكيد الحذف',
      confirmDeleteDesc: 'هل أنت متأكد من حذف هذه الوثيقة؟',
      cancel: 'إلغاء',
      confirm: 'حذف',
    },
    requests: {
      title: 'طلبات الحرفاء',
      subtitle: 'صندوق وارد ذكي يديره Assistant Agent',
      originalMessage: 'رسالة الحريف الأصلية',
      aiInterpretation: 'تفسير Assistant Agent',
      requiredDocs: 'الوثائق المطلوبة',
      receivedDocs: 'الوثائق المستلمة',
      missingDocs: 'الوثائق الناقصة',
      suggestedResponse: 'الرد المقترح',
      draftMissingBtn: 'صياغة طلب وثائق ناقصة',
      sendDraftBtn: 'إرسال الطلب للحريف',
    },
    validation: {
      title: 'مركز المصادقة',
      subtitle: 'مصادقة المحاسب إلزامية قبل تنفيذ أي إجراء حساس',
      humanInLoopNotice:
        'حوكمة صارمة: لا يتم تنفيذ أي قيد محاسبي أو مطابقة حساسة دون موافقة المحاسب الصريحة.',
      aiRecommendation: 'توصية الذكاء الاصطناعي',
      evidenceUsed: 'الأدلة المعتمدة',
      extractedData: 'البيانات المستخرجة',
      explanation: 'التفسير المفصل',
      potentialRisks: 'المخاطر المحتملة',
      approve: 'موافقة',
      reject: 'رفض',
      requestChanges: 'طلب تعديلات',
    },
    reports: {
      title: 'التقارير والإحصائيات',
      subtitle: 'مؤشرات الأداء المالي وجودة عمل وكلاء الذكاء الاصطناعي',
      exportCsv: 'تصدير CSV',
      exportExcel: 'تصدير Excel',
      monthlyActivity: 'النشاط المالي الشهري',
      reconciliationRate: 'نسبة نجاح المطابقة',
      anomalyDistribution: 'توزيع الشذوذات',
      docStats: 'إحصائيات معالجة الوثائق',
      aiPerformance: 'مؤشرات أداء الذكاء الاصطناعي',
    },
    logs: {
      title: 'سجل النشاط',
      subtitle: 'سجل تدقيق زمني لأفعال الذكاء الاصطناعي ومصادقات المحاسب',
      actor: 'المستخدم أو وكيل الذكاء الاصطناعي',
      action: 'الإجراء المنفذ',
      document: 'الوثيقة المرتبطة',
      timestamp: 'التاريخ والوقت',
      result: 'النتيجة',
      approvalStatus: 'حالة المصادقة',
    },
    common: {
      all: 'الكل',
      search: 'بحث',
      status: 'الحالة',
      priority: 'الأولوية',
      client: 'الحريف',
      date: 'التاريخ',
      amount: 'المبلغ',
      actions: 'إجراءات',
      close: 'إغلاق',
      save: 'حفظ',
    },
    adminNav: {
      overview: 'نظرة عامة للإدارة',
      users: 'إدارة المستخدمين',
      accountants: 'المحاسبون',
      clients: 'الشركات الحريفة',
      roles: 'الأدوار والصلاحيات',
      monitoring: 'المراقبة الشاملة',
      settings: 'إعدادات النظام',
    },
    clientNav: {
      overview: 'لوحة المتابعة',
      requests: 'طلباتي',
      newRequest: 'طلب جديد',
      documents: 'وثائقي',
      missingDocuments: 'الوثائق الناقصة',
      tracking: 'تتبع الطلبات',
      messages: 'الرسائل',
      obligations: 'التزاماتي ووثائقي',
      invoicing: 'الفوترة',
      profile: 'ملفي الشخصي',
      settings: 'ملفي الشخصي',
    },
    roleAuth: {
      demoSectionTitle: 'دخول تجريبي حسب الدور (مصادقة محاكاة)',
      demoDisclaimer: 'حسابات تجريبية للواجهة الأمامية فقط — مصادقة محاكاة.',
      roleAdmin: 'مدير',
      roleAccountant: 'محاسب',
      roleClient: 'حريف',
      signInAs: 'الدخول بصفتي',
    },
    adminPages: {
      overviewTitle: 'إدارة المنصة الشاملة',
      overviewSubtitle:
        'مراقبة شاملة للشركات الحريفة والمحاسبين والمستخدمين ومعالجات الذكاء الاصطناعي',
      totalClients: 'الشركات المسجلة',
      activeAccountants: 'المحاسبون النشطون',
      totalUsers: 'مستخدمو المنصة',
      aiDocsProcessed: 'الوثائق المعالجة آلياً',
      pendingValidations: 'المصادقات المعلقة',
      platformActivity: 'نشاط المنصة الشهري',
      recentClients: 'أحدث الشركات المسجلة',
      recentAccountantActivity: 'النشاط الأخير للمحاسبين',
      systemAlerts: 'تنبيهات النظام والأمان',
      usersTitle: 'إدارة المستخدمين',
      usersSubtitle: 'إنشاء الحسابات وتعيين الأدوار وتفعيل أو تعليق الوصول',
      addUser: 'مستخدم جديد',
      accountantsTitle: 'إدارة المحاسبين',
      accountantsSubtitle: 'دليل المحاسبين، حجم العمل، مؤشرات الأداء وتعيين الحرفاء',
      addAccountant: 'إضافة محاسب',
      clientsTitle: 'إدارة الشركات الحريفة',
      clientsSubtitle: 'السجل الجبائي التونسي (المعرف الجبائي، RNE) وتعيين المحاسب المسؤول',
      addClient: 'شركة جديدة',
      rolesTitle: 'الأدوار والصلاحيات (RBAC)',
      rolesSubtitle: 'مصفوفة تفاعلية للصلاحيات حسب الدور على منصة ComptaFlow AI',
      monitoringTitle: 'المراقبة الشاملة وسجل التدقيق',
      monitoringSubtitle: 'متابعة تسجيلات الدخول، الرفع، أحداث الذكاء الاصطناعي وتنبيهات الأمان',
      settingsTitle: 'إعدادات النظام للمنصة',
      settingsSubtitle: 'إعدادات المنصة الشاملة المستقلة عن إعدادات مكتب المحاسب',
    },
    clientPages: {
      dashboardSubtitle: 'تابع طلباتك المحاسبية، الوثائق المطلوبة ومراسلاتك مع المحاسب.',
      totalRequests: 'إجمالي الطلبات',
      inProgressRequests: 'طلبات قيد المعالجة',
      waitingDocsRequests: 'بانتظار وثائق',
      completedRequests: 'طلبات مكتملة',
      newRequestBtn: 'طلب جديد',
      myRequestsTitle: 'طلباتي المحاسبية',
      myRequestsSubtitle: 'تصفح جميع طلبات شركتك وحالاتها والملفات المرتبطة بها',
      newRequestTitle: 'تقديم طلب محاسبي جديد',
      newRequestSubtitle: 'تقديم طلب موجه مع إرفاق الوثائق في 4 خطوات',
      myDocsTitle: 'وثائقي',
      myDocsSubtitle: 'رفع، تصفية، معاينة وتحميل وثائق شركتك',
      missingDocsTitle: 'الوثائق الناقصة المطلوبة',
      missingDocsSubtitle: 'المؤيدات التي طلبها محاسبك المعتمد',
      trackingTitle: 'تتبع مراحل الطلبات',
      trackingSubtitle: 'متابعة شفافة لكل مرحلة من مراحل معالجة ملفاتك',
      messagesTitle: 'المراسلات مع المحاسب',
      messagesSubtitle: 'محادثة مباشرة وتبادل الوثائق مع المحاسب المسؤول',
      profileTitle: 'ملف الشركة',
      profileSubtitle: 'بيانات الاتصال والمعرفات الجبائية المحمية',
    },
  },
};
