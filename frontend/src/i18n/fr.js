// French UI labels. Plain words, no jargon.
export const fr = {
  appName: 'MIZAN',
  nav: { board: 'Tableau de bord', newRequest: 'Nouvelle demande', audit: "Journal d'audit", logout: 'Se déconnecter' },
  login: { title: 'Connexion', username: 'Identifiant', password: 'Mot de passe', submit: 'Se connecter' },
  board: {
    title: 'Tableau de bord',
    empty: 'Aucun dossier ici.',
    loading: 'Chargement des dossiers…',
    error: 'Impossible de charger les dossiers.',
    columns: {
      received: 'Reçu',
      waitingDocs: 'En attente de documents',
      waitingValidation: 'En attente de validation',
      done: 'Terminé',
      needsHuman: 'À vérifier',
    },
  },
  states: {
    RECEIVED: 'Reçu', CLASSIFIED: 'Classé', CHECKING_DOCS: 'Vérification des documents',
    WAITING_DOCS: 'Documents manquants', EXTRACTING: 'Lecture des documents', VALIDATED: 'Contrôlé',
    DRAFTED: 'Réponse préparée', WAITING_VALIDATION: 'À valider', APPROVED: 'Approuvé', REJECTED: 'Rejeté',
    EDITED: 'Modifié', SENT: 'Envoyé', DONE: 'Terminé', NEEDS_HUMAN: 'À vérifier par un comptable',
  },
  types: {
    vat_monthly: 'Déclaration TVA', payroll_cnss: 'Paie / CNSS', year_end_closing: 'Clôture annuelle',
    bank_loan_file: 'Dossier de crédit', invoice_to_record: 'Facture à enregistrer',
    new_client_onboarding: 'Nouveau client', other: 'Autre demande',
  },
  languages: { fr: 'Français', ar: 'Arabe', en: 'Anglais', darija: 'Darija' },
  urgency: { low: 'Pas urgent', normal: 'Normal', high: 'Urgent' },
  newRequest: {
    title: 'Nouvelle demande client',
    client: 'Client', noClient: '— Client inconnu —', channel: 'Canal',
    channels: { form: 'Formulaire', email: 'E-mail', photo: 'Photo' },
    text: 'Message du client', submit: 'Envoyer à l’agent', sent: 'Demande enregistrée. L’agent la traite.',
    open: 'Voir le tableau de bord',
  },
  audit: {
    title: "Journal d'audit", verify: 'Vérifier la chaîne', intact: 'Chaîne intacte', broken: 'Chaîne rompue',
    empty: 'Aucune entrée.', loading: 'Chargement…', error: 'Impossible de charger le journal.',
  },
}
