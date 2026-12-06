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
 ('dde47abe37975cd2527126fca3b10d90cf1ef05ea565fbbebd6d2516de876cc1', 'c-nova-olive'),
 ('c1d50dd03ed3c05052ae148a93bb98feda9de497afbce679db39deabf0f8b651', 'c-nova-olive'),
 ('a900049537d55a06a6885a42a78871ece367bde742e9dd20a0fb3e5d69ba11c1', 'c-pixel-print'),
 ('3175d057de99e158b38fbe72e9b196a1c9691170751b4f2a6b0122cf3b4029fe', 'c-bluecoast')
