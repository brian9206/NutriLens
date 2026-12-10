#!/bin/sh
set -e

# Apply pending Prisma migrations before the server starts, unless DISABLE_AUTO_MIGRATE=true.
if [ "${DISABLE_AUTO_MIGRATE:-false}" = "true" ]; then
  echo "DISABLE_AUTO_MIGRATE=true, skipping 'prisma migrate deploy'."
else
  echo "Applying database migrations..."
  node node_modules/prisma/build/index.js migrate deploy
fi

exec node server.js
