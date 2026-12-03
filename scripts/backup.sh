#!/bin/sh
# Dump the CodeTogether database to a gzip file and prune old backups.
# Relies on libpq env vars: PGHOST, PGUSER, PGPASSWORD, PGDATABASE.
set -eu

: "${PGHOST:?PGHOST is required}"
: "${PGUSER:?PGUSER is required}"
: "${PGDATABASE:?PGDATABASE is required}"

BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="${BACKUP_DIR}/${PGDATABASE}_${timestamp}.sql.gz"

echo "[backup] dumping ${PGDATABASE} from ${PGHOST} -> ${target}"
pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" --no-owner --no-privileges \
    | gzip -9 > "${target}.tmp"
mv "${target}.tmp" "$target"
echo "[backup] wrote ${target}"

find "$BACKUP_DIR" -maxdepth 1 -type f -name "${PGDATABASE}_*.sql.gz" \
    -mtime +"$RETENTION_DAYS" -print -delete
echo "[backup] pruned backups older than ${RETENTION_DAYS} days"
