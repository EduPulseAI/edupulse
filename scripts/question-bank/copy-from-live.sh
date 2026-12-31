#!/usr/bin/env bash
# Replaces the local question bank's data with a copy of the live bank's. Run it again to refresh.
#
#   docker compose --profile bank up -d question-bank   # once, so the local tables exist
#   scripts/question-bank/copy-from-live.sh
#
# Reads the live database (QB_DATABASE_* in .env) in one read-only transaction and never writes to it.
# Left out: the outbox, whose events the local bank would publish, and the audit log. IDs are kept, so
# option sets written locally still match after a refresh.
set -euo pipefail
cd "$(dirname "$0")/../.."

setting() { sed -n "s/^$1=//p" .env | tail -1 | tr -d '\r' | sed -E "s/^([\"'])(.*)\1\$/\2/"; }
for name in HOST PORT NAME SCHEMA SSL_MODE USER PASSWORD; do
  key=QB_DATABASE_$name
  [ -n "${!key:-}" ] || printf -v "$key" '%s' "$(setting "$key")"
  [ -n "${!key}" ] || { echo "Set $key in .env" >&2; exit 1; }
done
LOCAL_DB=${LOCAL_DB:-question_bank}

# Parents before children
TABLES="intensity_scale tag question question_version question_tag question_intensity question_mcq_approval"

local_psql() { docker compose exec -T postgres sh -c 'exec psql -X -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$0" "$@"' "$LOCAL_DB" "$@"; }
export PGHOST=$QB_DATABASE_HOST PGPORT=$QB_DATABASE_PORT PGDATABASE=$QB_DATABASE_NAME PGUSER=$QB_DATABASE_USER
export PGPASSWORD=$QB_DATABASE_PASSWORD PGSSLMODE=$QB_DATABASE_SSL_MODE PGOPTIONS="-c default_transaction_read_only=on"
live_psql() {
  docker compose exec -T -e PGHOST -e PGPORT -e PGDATABASE -e PGUSER -e PGPASSWORD -e PGSSLMODE -e PGOPTIONS \
    -e PGCONNECT_TIMEOUT=15 postgres psql -X -q -v ON_ERROR_STOP=1 "$@"
}

DIR=$(docker compose exec -T postgres mktemp -d)
trap 'docker compose exec -T postgres rm -rf "$DIR"' EXIT

read_sql="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;"
write_sql="BEGIN; TRUNCATE $(echo $TABLES | tr ' ' ,), outbox_event, question_audit;"
count_sql=""
for table in $TABLES; do
  # Without generated columns, which cannot be written
  columns=$(local_psql -At -c "SELECT string_agg(column_name, ',' ORDER BY ordinal_position) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = '$table' AND is_generated = 'NEVER'")
  [ -n "$columns" ] || { echo "No local table $table. Start the local question bank once first." >&2; exit 1; }
  read_sql+=$'\n'"\\copy (SELECT $columns FROM \"$QB_DATABASE_SCHEMA\".$table) TO '$DIR/$table'"
  write_sql+=$'\n'"\\copy $table ($columns) FROM '$DIR/$table'"
  count_sql+="${count_sql:+ UNION ALL }SELECT '$table', count(*) FROM $table"
done

echo "Reading the live question bank..."
live_psql <<<"$read_sql"$'\n'"COMMIT;"
echo "Replacing the local data..."
local_psql <<<"$write_sql"$'\n'"COMMIT;"

# Answers cached from the old data
docker compose exec -T redis sh -c 'for p in "question-bank::*" "quiz:pool:*"; do redis-cli --scan --pattern "$p" | xargs -r redis-cli del; done' >/dev/null
local_psql -At -F ': ' -c "$count_sql"
