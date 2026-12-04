#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup.dump> [container] [database] [username]"
  exit 1
fi

DUMP_FILE="$1"
CONTAINER="${2:-kalagiri-postgres-1}"
DATABASE="${3:-kalasathi}"
USERNAME="${4:-kalasathi}"

if [ ! -f "$DUMP_FILE" ]; then
  echo "Backup file not found: $DUMP_FILE"
  exit 1
fi

echo "Restoring ${DUMP_FILE} into ${DATABASE} on ${CONTAINER}..."
docker exec -i "$CONTAINER" pg_restore --clean --if-exists --no-owner -U "$USERNAME" -d "$DATABASE" < "$DUMP_FILE"
echo "Restore complete."
