-- From the team's ComptaFlow backend, adapted: client company profile, accountant assignment, user
-- profile, in-app notifications (stored as i18n keys, shown in fr / ar / en) and platform settings.

ALTER TABLE clients
  ADD COLUMN tax_id VARCHAR(40) NULL,
  ADD COLUMN rne_number VARCHAR(40) NULL,
  ADD COLUMN city VARCHAR(120) NULL,
  ADD COLUMN contact_person VARCHAR(150) NULL,
  ADD COLUMN contact_email VARCHAR(180) NULL,
  ADD COLUMN contact_phone VARCHAR(40) NULL,
  ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active',
  ADD COLUMN created_at DATETIME(6) NULL;

CREATE TABLE client_accountants (
  client_id VARCHAR(36) NOT NULL,
  username VARCHAR(64) NOT NULL,
  assigned_by VARCHAR(64) NOT NULL,
  assigned_at DATETIME(6) NOT NULL,
  PRIMARY KEY (client_id, username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE users
  ADD COLUMN full_name VARCHAR(150) NULL,
  ADD COLUMN email VARCHAR(180) NULL,
  ADD COLUMN phone VARCHAR(40) NULL,
  ADD COLUMN last_login_at DATETIME(6) NULL;

CREATE TABLE notifications (
  id VARCHAR(36) PRIMARY KEY,
  username VARCHAR(64) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  params JSON NOT NULL,
  route VARCHAR(200) NOT NULL,
  severity VARCHAR(16) NOT NULL DEFAULT 'info',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  KEY idx_user (username, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE platform_settings (
  k VARCHAR(64) PRIMARY KEY,
  v JSON NOT NULL,
  updated_by VARCHAR(64) NOT NULL,
  updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
