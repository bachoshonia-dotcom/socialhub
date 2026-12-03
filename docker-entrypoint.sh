#!/bin/sh
set -e
# Apply pending database migrations first (idempotent). Disable with RUN_MIGRATIONS=false
# when migrations run elsewhere (e.g. the GitHub Actions deploy job).
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "→ prisma migrate deploy"
  prisma migrate deploy --schema=./prisma/schema.prisma
fi
exec "$@"
