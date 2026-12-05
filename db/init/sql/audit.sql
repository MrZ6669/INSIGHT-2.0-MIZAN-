-- Append-only, hash-chained audit log (MASTER_PROMPT section 10). Applied as root by 01_users.sh.
-- __SCHEMA__ is replaced by `audit` or `audit_test`.
CREATE TABLE IF NOT EXISTS `__SCHEMA__`.audit_log (
  seq BIGINT AUTO_INCREMENT PRIMARY KEY,
  ts DATETIME(6) NOT NULL,
  actor VARCHAR(16) NOT NULL,
  actor_id VARCHAR(64),
  file_id VARCHAR(36),
  step VARCHAR(64),
  action VARCHAR(64) NOT NULL,
  input_ref VARCHAR(255),
  input_summary TEXT,
  result VARCHAR(16) NOT NULL,
  reason TEXT,
  model VARCHAR(64),
  data_class VARCHAR(16),
  target VARCHAR(16),
  duration_ms INT,
  prev_hash CHAR(64) NOT NULL,
  hash CHAR(64) NOT NULL UNIQUE,
  KEY idx_file (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TRIGGER `__SCHEMA__`.audit_no_update BEFORE UPDATE ON `__SCHEMA__`.audit_log FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_log is append-only';

CREATE TRIGGER `__SCHEMA__`.audit_no_delete BEFORE DELETE ON `__SCHEMA__`.audit_log FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_log is append-only';
