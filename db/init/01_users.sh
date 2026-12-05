#!/bin/bash
# MySQL entrypoint init script: runs ONCE, as root, on the first start of an empty data volume.
# Creates the schemas, the two least-privilege users and the root-owned audit/vault tables.
# Passwords come from the container environment; nothing is hard-coded.
set -euo pipefail

: "${MYSQL_APP_PASSWORD:?MYSQL_APP_PASSWORD must be set}"
: "${MYSQL_GATEWAY_PASSWORD:?MYSQL_GATEWAY_PASSWORD must be set}"

run_sql() { mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" "$@"; }

# Apply a schema template, replacing __SCHEMA__ with the real schema name.
apply_template() { sed "s/__SCHEMA__/$2/g" "/docker-entrypoint-initdb.d/sql/$1" | run_sql; }

run_sql <<SQL
CREATE USER IF NOT EXISTS 'app_user'@'%' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
CREATE USER IF NOT EXISTS 'gateway_user'@'%' IDENTIFIED BY '${MYSQL_GATEWAY_PASSWORD}';
SQL

# Production schemas and their test copies (tests never touch the demo data).
for suffix in "" "_test"; do
  insight="insight${suffix}"; audit="audit${suffix}"; vault="vault${suffix}"
  run_sql <<SQL
CREATE DATABASE IF NOT EXISTS \`${insight}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS \`${audit}\`   CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS \`${vault}\`   CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SQL
  apply_template audit.sql "${audit}"
  apply_template vault.sql "${vault}"
  run_sql <<SQL
-- app_user: full DML + DDL on its own schema (migrations), INSERT + SELECT only on audit, nothing on vault.
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES ON \`${insight}\`.* TO 'app_user'@'%';
GRANT SELECT, INSERT ON \`${audit}\`.* TO 'app_user'@'%';
-- gateway_user: only the vault (token map, raw document references).
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${vault}\`.* TO 'gateway_user'@'%';
SQL
done
run_sql -e "FLUSH PRIVILEGES;"
echo "[init] schemas, users and grants created"
