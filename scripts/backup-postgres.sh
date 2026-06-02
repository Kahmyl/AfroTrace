#!/usr/bin/env bash
set -euo pipefail

DRY_RUN=0
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=1
fi

DATABASE_URL="${BACKUP_DATABASE_URL:-${DATABASE_URL:-}}"
BACKUP_DIR="${BACKUP_DIR:-./backups/postgres}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

if [[ -z "$DATABASE_URL" ]]; then
  echo "BACKUP_DATABASE_URL or DATABASE_URL is required." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "pg_dump is required." >&2
  exit 1
fi

if [[ "$DRY_RUN" == "1" ]]; then
  echo "dry-run: pg_dump is available"
  echo "dry-run: backup directory would be $BACKUP_DIR"
  echo "dry-run: retention days would be $RETENTION_DAYS"
  exit 0
fi

mkdir -p "$BACKUP_DIR"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$BACKUP_DIR/afrotrace-postgres-$timestamp.dump"

pg_dump "$DATABASE_URL" --format=custom --no-owner --file="$output"
find "$BACKUP_DIR" -type f -name 'afrotrace-postgres-*.dump' -mtime +"$RETENTION_DAYS" -delete

echo "$output"
