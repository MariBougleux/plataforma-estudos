#!/usr/bin/env bash
# Testa as migrações num Postgres local descartável (precisa do PostgreSQL 15+ instalado).
# Uso: PGHOST=... PGPORT=... PGUSER=postgres ./scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="plataforma_teste_$$"
psql -v ON_ERROR_STOP=1 -q -c "create database $DB"
trap 'psql -q -c "drop database if exists $DB" >/dev/null' EXIT
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do
  echo "Aplicando $f"
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"
done
psql -q -d "$DB" -f supabase/tests/01_rls_e_gatilhos.sql
