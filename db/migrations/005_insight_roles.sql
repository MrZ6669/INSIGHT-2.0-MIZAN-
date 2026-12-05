-- Three roles: client (own portal, linked to one client), accountant (files, approvals), admin (users,
-- audit, system). Each user has a UI language (fr | ar | en).

ALTER TABLE users
  ADD COLUMN client_id VARCHAR(36) NULL,
  ADD COLUMN locale VARCHAR(5) NOT NULL DEFAULT 'fr',
  ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1;
