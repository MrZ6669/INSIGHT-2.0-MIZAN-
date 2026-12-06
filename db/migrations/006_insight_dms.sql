-- Client document folders (DMS), firm requests for a missing document, and the monthly workflow.
-- A document always belongs to a file (request) so the agent reads it and the approval gate applies.

ALTER TABLE documents
  ADD COLUMN folder VARCHAR(64) NULL,                    -- e.g. 02_comptabilite_mensuelle/factures_achat
  ADD COLUMN period CHAR(7) NULL,                        -- YYYY-MM for monthly folders
  ADD COLUMN client_visible TINYINT(1) NOT NULL DEFAULT 1,
  -- uploaded_by: client | accountant (NULL = older rows)
  ADD COLUMN uploaded_by VARCHAR(16) NULL;

CREATE TABLE missing_requests (
  id VARCHAR(36) PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  client_id VARCHAR(36) NOT NULL,
  label VARCHAR(255) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  deadline DATE NULL,
  folder VARCHAR(64) NULL,
  period CHAR(7) NULL,
  created_by VARCHAR(64) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  KEY idx_client (client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE client_workflow (
  client_id VARCHAR(36) NOT NULL,
  period CHAR(7) NOT NULL,
  stage TINYINT NOT NULL,                                -- 1..7, see app/dms.py WORKFLOW
  updated_by VARCHAR(64) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  PRIMARY KEY (client_id, period)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
