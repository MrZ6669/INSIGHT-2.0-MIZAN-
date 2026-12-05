-- Documents, invoices (tokens only), outbox with approval fields, and the record of masked cloud payloads.

CREATE TABLE documents (
  id VARCHAR(36) PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  raw_ref VARCHAR(36) NOT NULL,            -- vault.raw_documents.ref (file bytes live in the gateway)
  filename VARCHAR(255),
  ext VARCHAR(8),
  sha256 CHAR(64) NOT NULL,
  kind VARCHAR(24),                        -- invoice | bank_statement | payslip | contract | other
  doc_type VARCHAR(32),                    -- checklist type: sales_invoice | purchase_invoice | ...
  source_format VARCHAR(16),               -- scan | photo | pdf_text | xml
  ocr_confidence DOUBLE,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',  -- pending | present | invalid | unreadable
  status_reason VARCHAR(255),
  text_masked MEDIUMTEXT,
  created_at DATETIME(6) NOT NULL,
  KEY idx_file (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE invoices (
  id VARCHAR(36) PRIMARY KEY,
  doc_id VARCHAR(36) NOT NULL,
  file_id VARCHAR(36) NOT NULL,
  client_id VARCHAR(36),
  direction VARCHAR(16),                   -- sales | purchase | unknown
  supplier_token VARCHAR(32),              -- seller token
  buyer_token VARCHAR(32),
  supplier_tax_id_token VARCHAR(32),
  iban_token VARCHAR(32),
  number VARCHAR(64),
  date DATE,
  source_format VARCHAR(16),
  invoice_lines JSON,
  ht_m BIGINT, vat_m BIGINT, timbre_m BIGINT, ttc_m BIGINT,
  confidence DOUBLE,
  checks JSON,
  created_at DATETIME(6) NOT NULL,
  KEY idx_file (file_id),
  KEY idx_supplier (supplier_token, number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE outbox (
  id VARCHAR(36) PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  kind VARCHAR(24) NOT NULL,               -- client_message | reminder | export | master_data_change | close_file
  payload JSON NOT NULL,                   -- {subject, body, language}
  why JSON,                                -- plan, documents used, rules fired, alerts, summary
  proposed_by VARCHAR(16) NOT NULL,
  edited BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(24) NOT NULL,             -- pending_approval | approved | rejected | sent
  approved_by VARCHAR(64),
  approved_at DATETIME(6),
  rejected_reason VARCHAR(500),
  sent_at DATETIME(6),
  created_at DATETIME(6) NOT NULL,
  KEY idx_status (status),
  KEY idx_file (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE cloud_payloads (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ts DATETIME(6) NOT NULL,
  file_id VARCHAR(36),
  task VARCHAR(64) NOT NULL,
  sha256 CHAR(64) NOT NULL,
  payload MEDIUMTEXT NOT NULL,             -- exactly what was sent to the hosted model (masked)
  KEY idx_file (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
