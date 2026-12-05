-- Core business tables of the `insight` schema (applied by app/migrate.py as app_user).
-- Amounts are BIGINT millimes, text is utf8mb4 (Arabic), times are DATETIME(6) UTC.

CREATE TABLE users (
  username VARCHAR(64) PRIMARY KEY,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'accountant',
  created_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE clients (
  id VARCHAR(36) PRIMARY KEY,
  display_name VARCHAR(255) NOT NULL,     -- fictitious firm client name, shown only to the accountant
  name_token VARCHAR(32) NOT NULL,        -- token used in anything sent to the cloud
  sector VARCHAR(16),                     -- services | goods | mixed (NULL = unknown -> unsure)
  regime VARCHAR(16),                     -- reel | forfait
  vat_registered BOOLEAN,
  public_entity_supplier BOOLEAN,
  el_fatoora_subscribed BOOLEAN,
  certificate_ok BOOLEAN,
  teif_software BOOLEAN,
  preferred_language VARCHAR(8)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE requests (
  id VARCHAR(36) PRIMARY KEY,
  channel VARCHAR(16) NOT NULL,           -- email | form | photo
  received_at DATETIME(6) NOT NULL,
  sender_ref VARCHAR(64),
  client_id VARCHAR(36),
  type VARCHAR(48),
  language VARCHAR(8),
  urgency VARCHAR(8),
  needs JSON,
  body_masked MEDIUMTEXT,                 -- redacted text only; the raw text lives in the vault
  raw_ref VARCHAR(36),                    -- vault.raw_texts.ref
  KEY idx_client (client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE files (
  id VARCHAR(36) PRIMARY KEY,
  client_id VARCHAR(36),
  request_id VARCHAR(36) NOT NULL,
  state VARCHAR(24) NOT NULL,
  priority INT NOT NULL DEFAULT 0,
  required_docs JSON,
  state_reason VARCHAR(255),
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  KEY idx_state (state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Three fictitious demo clients (MASTER_PROMPT section 12). Profiles drive the e-invoicing radar.
INSERT INTO clients VALUES
 ('c-dar-yasmine', 'Dar Yasmine Services SARL (fictitious)', '[CLIENT_1]', 'services', 'reel', TRUE, FALSE, FALSE, FALSE, FALSE, 'fr'),
 ('c-atlas-textile', 'Atlas Textile Demo SA (fictitious)', '[CLIENT_2]', 'goods', 'reel', TRUE, TRUE, TRUE, TRUE, TRUE, 'fr'),
 ('c-cafe-ribat', 'Café Ribat Demo (fictitious)', '[CLIENT_3]', 'mixed', 'forfait', FALSE, FALSE, NULL, NULL, NULL, 'darija');
