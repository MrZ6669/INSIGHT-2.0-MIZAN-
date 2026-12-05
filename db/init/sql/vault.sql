-- Vault: real values behind tokens, readable only by gateway_user. Applied as root by 01_users.sh.
-- __SCHEMA__ is replaced by `vault` or `vault_test`.
CREATE TABLE IF NOT EXISTS `__SCHEMA__`.token_map (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  scope VARCHAR(36) NOT NULL,            -- file id (tokens are stable per file) or 'global'
  token VARCHAR(32) NOT NULL,            -- e.g. [IBAN_1]
  kind VARCHAR(16) NOT NULL,             -- IBAN, RIB, MF, CIN, TEL, EMAIL, CLIENT, SUPPLIER
  value TEXT NOT NULL,
  value_sha256 CHAR(64) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  UNIQUE KEY uq_scope_token (scope, token),
  UNIQUE KEY uq_scope_value (scope, value_sha256)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `__SCHEMA__`.raw_texts (
  ref VARCHAR(36) PRIMARY KEY,           -- referenced from insight as raw_ref
  scope VARCHAR(36) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `__SCHEMA__`.raw_documents (
  ref VARCHAR(36) PRIMARY KEY,
  scope VARCHAR(36) NOT NULL,
  path VARCHAR(512) NOT NULL,
  created_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
