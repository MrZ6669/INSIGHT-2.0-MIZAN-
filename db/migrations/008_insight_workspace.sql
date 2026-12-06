-- Records for the screens of the team's front that our pipeline does not model yet: client invoicing
-- (customers, suppliers, products, invoices, quotes, delivery notes, credit notes, payments, settings),
-- accountant tasks, onboarding documents, custom folders and bank lines. Owned by one client company.
-- Amounts inside data are recomputed by the server; totals are kept in millimes in total_m.
CREATE TABLE IF NOT EXISTS workspace_records (
  id VARCHAR(64) PRIMARY KEY,
  client_id VARCHAR(36) NOT NULL,
  kind VARCHAR(32) NOT NULL,
  data JSON NOT NULL,
  total_m BIGINT NULL,
  created_by VARCHAR(64) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  KEY ix_ws_client_kind (client_id, kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
