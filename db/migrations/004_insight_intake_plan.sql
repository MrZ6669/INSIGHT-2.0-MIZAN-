-- E-mail intake (sender -> client by SHA-256 of the address, no address stored), processed-mail memory,
-- and the per-file plan chosen by the planner.

CREATE TABLE client_contacts (
  email_sha256 CHAR(64) PRIMARY KEY,
  client_id VARCHAR(36) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE inbox_seen (
  sha256 CHAR(64) PRIMARY KEY,
  file_id VARCHAR(36),
  seen_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE files ADD COLUMN plan JSON NULL;

-- Fictitious contact addresses of the demo clients (hashes only).
INSERT INTO client_contacts VALUES
 ('dadbbc273f843724eb8f047fc5585dfd7b2f0196342b06e6b6c26a15fa34a106', 'c-atlas-textile'),
 ('fcd3174818df9d4f05f1e01a102508ff124b9c28574bc78865e8a9a7ec08b265', 'c-atlas-textile'),
 ('7946dbfdd806c316ee4a9edb45b2dc210f29a7355121a8b3153efb4d5eea6307', 'c-cafe-ribat'),
 ('19833647155415c56f6828958e1fbe746fecb86037b94fc2952a9bbe394908ac', 'c-dar-yasmine')
