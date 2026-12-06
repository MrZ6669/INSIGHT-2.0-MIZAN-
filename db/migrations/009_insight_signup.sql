-- Self sign-up: a new client company registers itself. The account stays inactive (pending_approval = 1)
-- until an admin approves it; nobody gets access from a public form alone.
ALTER TABLE users
  ADD COLUMN pending_approval TINYINT(1) NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX ux_users_email ON users (email);
