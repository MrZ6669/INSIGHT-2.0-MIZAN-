-- ComptaFlow AI — Phase 4A Tunisian Demo Seed Data
-- Demo credentials ONLY (is_demo = TRUE). Never reuse demo hashes in production.
-- Password for seeded demo accounts: Demo@2026! (BCrypt hash verified in AuthIntegrationTest)

INSERT INTO users (id, full_name, email, password_hash, phone, role, status, initials, is_demo, created_at, last_login_at) VALUES
('00000000-0000-0000-0000-000000000001', 'Karim Mansouri', 'admin@comptaflow.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 98 100 001', 'ADMIN', 'ACTIVE', 'KM', TRUE, '2025-01-10 09:00:00', '2026-12-05 10:15:00'),
('00000000-0000-0000-0000-000000000011', 'Sarah Ben Ali', 'sarah.benali@comptaflow.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 98 412 330', 'ACCOUNTANT', 'ACTIVE', 'SB', TRUE, '2025-01-15 09:00:00', '2026-12-05 09:30:00'),
('00000000-0000-0000-0000-000000000012', 'Youssef Khelifi', 'youssef.khelifi@comptaflow.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 97 228 910', 'ACCOUNTANT', 'ACTIVE', 'YK', TRUE, '2025-02-04 09:00:00', '2026-12-05 08:52:00'),
('00000000-0000-0000-0000-000000000013', 'Meriem Gharbi', 'meriem.gharbi@comptaflow.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 55 814 205', 'ACCOUNTANT', 'ACTIVE', 'MG', TRUE, '2025-04-12 09:00:00', '2026-12-04 17:40:00'),
('00000000-0000-0000-0000-000000000101', 'Amine Trabelsi', 'direction@carthage-distrib.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 71 842 190', 'CLIENT', 'ACTIVE', 'AT', TRUE, '2025-03-14 09:00:00', '2026-12-05 09:05:00'),
('00000000-0000-0000-0000-000000000102', 'Sonia Bouazizi', 'finance@maghreb-logistique.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 71 450 820', 'CLIENT', 'ACTIVE', 'SB', TRUE, '2025-05-02 09:00:00', '2026-12-04 16:10:00'),
('00000000-0000-0000-0000-000000000103', 'Hichem Siala', 'daf@sfaxplastique.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 74 298 410', 'CLIENT', 'ACTIVE', 'HS', TRUE, '2025-06-19 09:00:00', '2026-12-03 14:25:00'),
('00000000-0000-0000-0000-000000000104', 'Rami Jaziri', 'finance@bizerte-agro.tn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+216 72 431 770', 'CLIENT', 'SUSPENDED', 'RJ', TRUE, '2025-11-21 09:00:00', '2026-11-28 11:02:00');

INSERT INTO accountant_profiles (id, user_id, title, specialty, status, pending_tasks, validations_completed, avg_processing_minutes, accuracy_score) VALUES
('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', 'Expert-Comptable Senior', 'Fiscalité TVA, Import/Export & Rapprochement bancaire', 'ACTIVE', 8, 142, 11, 99.10),
('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000012', 'Comptable Confirmé', 'Comptabilité industrielle & Retenue à la source', 'ACTIVE', 5, 118, 14, 97.60),
('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000013', 'Auditrice Financière', 'Sociétés exportatrices, CNSS & Liasse fiscale', 'ACTIVE', 4, 96, 13, 98.40);

INSERT INTO client_companies (id, name, matricule_fiscal, tax_regime, rne_number, sector, contact_person, email, phone, city, status, monthly_volume_tnd, created_at) VALUES
('20000000-0000-0000-0000-000000000001', 'Carthage Distribution SARL', '1482930/A/M/000', 'Régime réel · TVA 19%', 'B0124892019', 'Commerce & Distribution', 'Amine Trabelsi', 'direction@carthage-distrib.tn', '+216 71 842 190', 'Tunis — Charguia II', 'ACTIVE', 48200.000, '2025-03-14 09:00:00'),
('20000000-0000-0000-0000-000000000002', 'Maghreb Logistique SA', '1120455/B/M/000', 'Régime réel · TVA 19%', 'B0198412016', 'Transport & Logistique', 'Sonia Bouazizi', 'finance@maghreb-logistique.tn', '+216 71 450 820', 'Ben Arous — Radès', 'ACTIVE', 74500.000, '2025-05-02 09:00:00'),
('20000000-0000-0000-0000-000000000003', 'Sfax Plastique Industrielle', '0945123/C/M/000', 'Régime réel · Export partiel', 'B0842102014', 'Industrie & Plasturgie', 'Hichem Siala', 'daf@sfaxplastique.tn', '+216 74 298 410', 'Sfax — ZI Thyna', 'ACTIVE', 63900.000, '2025-06-19 09:00:00'),
('20000000-0000-0000-0000-000000000004', 'TechnoPole El Ghazala', '1628491/D/P/000', 'Régime réel · Services IT', 'B0311092021', 'Technologies & Ingénierie', 'Nadia Ben Salem', 'admin@technopole-ghazala.tn', '+216 70 858 310', 'Ariana — El Ghazala', 'ACTIVE', 31400.000, '2025-09-08 09:00:00'),
('20000000-0000-0000-0000-000000000005', 'Bizerte Agro-Export', '1309812/E/M/000', 'Totalement exportatrice', 'B0422192018', 'Agroalimentaire & Export', 'Rami Jaziri', 'finance@bizerte-agro.tn', '+216 72 431 770', 'Bizerte — Zarzouna', 'ACTIVE', 89100.000, '2025-11-21 09:00:00'),
('20000000-0000-0000-0000-000000000006', 'Medina Consulting Group', '1754028/F/P/000', 'Régime réel · Conseil', 'B0154022023', 'Conseil & Audit', 'Leila Chebbi', 'compta@medina-consulting.tn', '+216 71 962 505', 'Tunis — Berges du Lac II', 'PENDING_ONBOARDING', 22800.000, '2026-11-28 09:00:00');

INSERT INTO accountant_client_assignments (id, accountant_id, company_id, is_primary, assigned_at) VALUES
('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', TRUE, '2025-03-14 09:00:00'),
('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', TRUE, '2025-05-02 09:00:00'),
('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', TRUE, '2025-06-19 09:00:00'),
('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000004', TRUE, '2025-09-08 09:00:00'),
('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000005', TRUE, '2025-11-21 09:00:00'),
('30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000006', TRUE, '2026-11-28 09:00:00');

INSERT INTO user_company_memberships (id, user_id, company_id, membership_role) VALUES
('35000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', '20000000-0000-0000-0000-000000000001', 'OWNER'),
('35000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000102', '20000000-0000-0000-0000-000000000002', 'OWNER'),
('35000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000103', '20000000-0000-0000-0000-000000000003', 'OWNER'),
('35000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000104', '20000000-0000-0000-0000-000000000005', 'OWNER');

-- RBAC Permissions Matrix
INSERT INTO role_permissions (id, role, permission_key, enabled) VALUES
('40000000-0000-0000-0000-000000000001', 'ADMIN', 'manage_users', TRUE),
('40000000-0000-0000-0000-000000000002', 'ADMIN', 'manage_accountants', TRUE),
('40000000-0000-0000-0000-000000000003', 'ADMIN', 'manage_clients', TRUE),
('40000000-0000-0000-0000-000000000004', 'ADMIN', 'upload_documents', FALSE),
('40000000-0000-0000-0000-000000000005', 'ADMIN', 'view_documents', TRUE),
('40000000-0000-0000-0000-000000000006', 'ADMIN', 'delete_documents', TRUE),
('40000000-0000-0000-0000-000000000007', 'ADMIN', 'create_requests', FALSE),
('40000000-0000-0000-0000-000000000008', 'ADMIN', 'process_requests', FALSE),
('40000000-0000-0000-0000-000000000009', 'ADMIN', 'approve_validations', FALSE),
('40000000-0000-0000-0000-000000000010', 'ADMIN', 'export_reports', TRUE),
('40000000-0000-0000-0000-000000000011', 'ADMIN', 'access_monitoring', TRUE),
('40000000-0000-0000-0000-000000000012', 'ADMIN', 'manage_system_settings', TRUE),
('40000000-0000-0000-0000-000000000013', 'ACCOUNTANT', 'manage_users', FALSE),
('40000000-0000-0000-0000-000000000014', 'ACCOUNTANT', 'manage_accountants', FALSE),
('40000000-0000-0000-0000-000000000015', 'ACCOUNTANT', 'manage_clients', FALSE),
('40000000-0000-0000-0000-000000000016', 'ACCOUNTANT', 'upload_documents', TRUE),
('40000000-0000-0000-0000-000000000017', 'ACCOUNTANT', 'view_documents', TRUE),
('40000000-0000-0000-0000-000000000018', 'ACCOUNTANT', 'delete_documents', TRUE),
('40000000-0000-0000-0000-000000000019', 'ACCOUNTANT', 'create_requests', FALSE),
('40000000-0000-0000-0000-000000000020', 'ACCOUNTANT', 'process_requests', TRUE),
('40000000-0000-0000-0000-000000000021', 'ACCOUNTANT', 'approve_validations', TRUE),
('40000000-0000-0000-0000-000000000022', 'ACCOUNTANT', 'export_reports', TRUE),
('40000000-0000-0000-0000-000000000023', 'ACCOUNTANT', 'access_monitoring', FALSE),
('40000000-0000-0000-0000-000000000024', 'ACCOUNTANT', 'manage_system_settings', FALSE),
('40000000-0000-0000-0000-000000000025', 'CLIENT', 'manage_users', FALSE),
('40000000-0000-0000-0000-000000000026', 'CLIENT', 'manage_accountants', FALSE),
('40000000-0000-0000-0000-000000000027', 'CLIENT', 'manage_clients', FALSE),
('40000000-0000-0000-0000-000000000028', 'CLIENT', 'upload_documents', TRUE),
('40000000-0000-0000-0000-000000000029', 'CLIENT', 'view_documents', TRUE),
('40000000-0000-0000-0000-000000000030', 'CLIENT', 'delete_documents', FALSE),
('40000000-0000-0000-0000-000000000031', 'CLIENT', 'create_requests', TRUE),
('40000000-0000-0000-0000-000000000032', 'CLIENT', 'process_requests', FALSE),
('40000000-0000-0000-0000-000000000033', 'CLIENT', 'approve_validations', FALSE),
('40000000-0000-0000-0000-000000000034', 'CLIENT', 'export_reports', FALSE),
('40000000-0000-0000-0000-000000000035', 'CLIENT', 'access_monitoring', FALSE),
('40000000-0000-0000-0000-000000000036', 'CLIENT', 'manage_system_settings', FALSE);

-- Documents
INSERT INTO documents (id, company_id, uploaded_by_user_id, file_name, file_type, file_size, storage_key, storage_provider, category, status, amount_tnd, tax_id, summary, upload_date, created_at) VALUES
('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'FAC-2026-0842_Carthage_Equipements.pdf', 'PDF', '428 Ko', 'seed/carthage/FAC-2026-0842.pdf', 'LOCAL', 'INVOICES', 'ANALYZED', 4106.500, '1482930/A/M/000', 'Facture équipement POS & lecteurs — TVA 19% vérifiée.', '2026-12-05', '2026-12-05 09:12:00'),
('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Releve_BIAT_Novembre_2026.csv', 'CSV', '210 Ko', 'seed/carthage/Releve_BIAT_Nov2026.csv', 'LOCAL', 'BANK_STATEMENTS', 'ANALYZED', NULL, NULL, 'Relevé mensuel BIAT transmis et validé pour rapprochement.', '2026-12-01', '2026-12-01 10:00:00'),
('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000102', 'Facture_STEG_Nov2026_Charguia.pdf', 'PDF', '312 Ko', 'seed/maghreb/Facture_STEG_Nov2026.pdf', 'LOCAL', 'INVOICES', 'ANALYZED', 450.000, '0000124/H/A/000', 'Consommation électricité moyenne tension — rapprochée BIAT.', '2026-12-04', '2026-12-04 15:00:00'),
('50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000104', 'Quittance_CNSS_T4_2026.jpg', 'JPG', '670 Ko', 'seed/bizerte/Quittance_CNSS_T4_2026.jpg', 'LOCAL', 'TAX_DOCUMENTS', 'ANALYZED', 6340.000, '1309812/E/M/000', 'Quittance CNSS trimestrielle validée.', '2026-11-29', '2026-11-29 14:00:00');

-- Client Requests
INSERT INTO client_requests (id, reference_code, company_id, assigned_accountant_id, created_by_user_id, subject, category, request_type, period_label, priority, status, original_message, ai_interpretation, suggested_response, date_received, created_at) VALUES
('60000000-0000-0000-0000-000000000001', 'REQ-401', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Préparation déclaration mensuelle TVA — Novembre 2026', 'Déclaration fiscale', 'TAX_DOCUMENTATION', 'Novembre 2026', 'URGENT', 'WAITING_DOCUMENTS', 'Bonjour Sarah, nous souhaitons clôturer la déclaration de novembre avant le 15. Pouvez-vous vérifier si toutes nos factures d''achat et la retenue à la source ont bien été intégrées ?', '2 pièces critiques manquent encore pour la déductibilité totale (RS et quittance douane).', 'Bonjour Amine, merci de transmettre les certificats RS signés et la quittance douane lot #18.', '2026-12-05', '2026-12-05 09:05:00'),
('60000000-0000-0000-0000-000000000002', 'REQ-406', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Rapprochement relevé BIAT & règlement Sfax Plastique (1 250 TND)', 'Analyse de relevé bancaire', 'BANK_ANALYSIS', 'Décembre 2026', 'NORMAL', 'PROCESSING', 'Merci de confirmer le rapprochement du virement Attijari de 1 250 TND en faveur de Sfax Plastique.', 'Correspondance identifiée sur la facture SPI-2026-714 (1 250,000 TND).', 'Bonjour Amine, votre virement est bien identifié face à SPI-2026-714.', '2026-12-02', '2026-12-02 14:10:00'),
('60000000-0000-0000-0000-000000000003', 'REQ-402', '20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000104', 'Justification frais de transit port de Radès (1 890 TND)', 'Pièce justificative', 'OTHER', 'Novembre 2026', 'HIGH', 'PROCESSING', 'Notre directeur financier demande pourquoi le virement du 26/11 vers le transitaire de Radès apparaît encore en suspens.', 'Écriture bancaire ATTIJARI-VIR-551882 bloquée faute de ventilation TVA.', 'Merci de déposer la note d''honoraires transitaire et la quittance douanière.', '2026-12-04', '2026-12-04 11:20:00');

INSERT INTO request_documents (id, request_id, document_id) VALUES
('65000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001'),
('65000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002');

INSERT INTO missing_document_requests (id, company_id, request_id, requested_by_accountant_id, document_name, reason, requested_at, deadline, status, uploaded_document_id, uploaded_at) VALUES
('70000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Certificats de retenue à la source signés', 'Requis pour imputer les retenues à la source effectuées par vos clients sur la déclaration mensuelle.', '2026-12-05', '2026-12-12', 'PENDING', NULL, NULL),
('70000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Quittance douane importation lot #18', 'Indispensable pour justifier la TVA déductible à l''importation avant le 15 décembre.', '2026-12-05', '2026-12-12', 'PENDING', NULL, NULL),
('70000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000005', '60000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Note d''honoraires transitaire & Quittance douane', 'Ventilation entre débours exonérés et honoraires soumis à TVA.', '2026-12-04', '2026-12-10', 'PENDING', NULL, NULL);

INSERT INTO client_messages (id, company_id, accountant_id, request_id, sender_user_id, sender_role, content, attachment_document_id, is_read, sent_at) VALUES
('75000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'CLIENT', 'Bonjour Sarah, nous avons déposé la facture Carthage Équipements et le relevé BIAT de novembre.', '50000000-0000-0000-0000-000000000001', TRUE, '2026-12-05 09:08:00'),
('75000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', 'ACCOUNTANT', 'Bonjour Amine, votre relevé BIAT et la facture FAC-2026-0842 (4 106,500 TND) ont bien été intégrés. Il nous manque encore les certificats RS et la quittance douane lot #18.', NULL, FALSE, '2026-12-05 10:22:00');

INSERT INTO request_timeline_events (id, request_id, step_key, title, description, step_status, actor_label, event_timestamp, sort_order) VALUES
('80000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'submitted', 'Demande soumise', 'Votre demande de préparation TVA Novembre 2026 a été enregistrée.', 'COMPLETED', 'Amine Trabelsi', '2026-12-05 09:05', 1),
('80000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 'docs_received', 'Documents initiaux reçus', 'Relevé BIAT Novembre et facture FAC-2026-0842 ajoutés au dossier.', 'COMPLETED', 'Carthage Distribution SARL', '2026-12-05 09:12', 2),
('80000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000001', 'missing_docs_requested', 'Pièces complémentaires demandées', '2 justificatifs attendus (Retenue à la source & Quittance douane).', 'ATTENTION', 'Sarah Ben Ali', '2026-12-05 10:20', 3);

INSERT INTO monitoring_events (id, user_id, actor_name, actor_role, category, action, target, details, severity, ip_address, occurred_at) VALUES
('85000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Karim Mansouri', 'ADMIN', 'LOGIN', 'Connexion Administrateur réussie', 'Portail Admin', 'Session ouverte depuis Tunis (TLS 1.3)', 'INFO', '197.14.88.21', '2026-12-05 10:15:00'),
('85000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000011', 'Sarah Ben Ali', 'ACCOUNTANT', 'VALIDATION', 'Rapprochement bancaire approuvé', 'BIAT-VIR-884210 (450,000 TND)', 'Facture STEG-2611-4490 rapprochée', 'INFO', '41.226.19.104', '2026-12-04 17:12:00'),
('85000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000101', 'Amine Trabelsi', 'CLIENT', 'CLIENT_REQUEST', 'Demande déclaration TVA soumise', 'REQ-401 · Carthage Distribution SARL', 'Clôture mensuelle TVA Novembre 2026 demandée', 'INFO', '197.28.110.42', '2026-12-05 09:05:00');

INSERT INTO notifications (id, recipient_user_id, title, description, route, severity, is_read, created_at) VALUES
('90000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', 'Nouvelle demande client : REQ-401', 'Carthage Distribution SARL — Déclaration mensuelle TVA Novembre 2026.', '/requests', 'WARNING', FALSE, '2026-12-05 09:05:00'),
('90000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000101', '2 pièces manquantes demandées (REQ-401)', 'Sarah Ben Ali attend les certificats RS et la quittance douane lot #18.', '/client/missing-documents', 'WARNING', FALSE, '2026-12-05 10:20:00');

INSERT INTO platform_settings (id, platform_name, support_email, default_currency, default_language, ocr_confidence_threshold, ai_auto_pre_classify, require_human_validation, email_notifications, critical_anomaly_alerts, audit_retention_years, document_retention_years, mfa_required, session_timeout_minutes, allow_client_self_upload, updated_at) VALUES
('99000000-0000-0000-0000-000000000001', 'ComptaFlow AI', 'support@comptaflow.tn', 'TND', 'fr', 88, TRUE, TRUE, TRUE, TRUE, 10, 10, TRUE, 60, TRUE, '2026-12-05 08:00:00');
