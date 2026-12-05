-- Supplier master data (tokens only), internal-control alerts and accountant-only internal notes.

CREATE TABLE suppliers (
  id VARCHAR(36) PRIMARY KEY,
  name_token VARCHAR(32) NOT NULL UNIQUE,
  tax_id_token VARCHAR(32),
  known_iban_token VARCHAR(32),
  usual_min_m BIGINT,
  usual_max_m BIGINT,
  first_seen DATE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE alerts (
  id VARCHAR(36) PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  doc_id VARCHAR(36),
  code VARCHAR(32) NOT NULL,
  severity VARCHAR(16) NOT NULL,          -- info | warning | critical
  legal_basis_key VARCHAR(32),
  evidence JSON,                          -- [{field, value_ref, doc_id}] tokens and numbers only
  status VARCHAR(16) NOT NULL DEFAULT 'open',  -- open | acknowledged | dismissed
  decided_by VARCHAR(64),
  decided_at DATETIME(6),
  created_at DATETIME(6) NOT NULL,
  KEY idx_file (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE internal_notes (
  id VARCHAR(36) PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  signals JSON NOT NULL,                  -- alert ids
  summary TEXT NOT NULL,
  recommendation VARCHAR(16) NOT NULL DEFAULT 'review',
  created_by VARCHAR(16) NOT NULL DEFAULT 'agent',
  visibility VARCHAR(24) NOT NULL DEFAULT 'accountant_only',
  status VARCHAR(16) NOT NULL DEFAULT 'open',
  decided_by VARCHAR(64),
  decided_at DATETIME(6),
  created_at DATETIME(6) NOT NULL,
  KEY idx_file (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
