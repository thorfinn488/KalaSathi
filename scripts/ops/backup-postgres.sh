#!/usr/bin/env bash
set -euo pipefail

CONTAINER="${1:-kalagiri-postgres-1}"
DATABASE="${2:-kalasathi}"
USERNAME="${3:-kalasathi}"
BACKUP_DIR="${4:-./backups}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/${DATABASE}_${TIMESTAMP}.dump"

echo "Creating compressed PostgreSQL backup at ${OUT_FILE}..."
docker exec "$CONTAINER" pg_dump -U "$USERNAME" -d "$DATABASE" -Fc > "$OUT_FILE"

echo "Verifying backup archive integrity..."
docker exec -i "$CONTAINER" pg_restore --list < "$OUT_FILE" >/dev/null

echo "Backup completed and verified: ${OUT_FILE}"
