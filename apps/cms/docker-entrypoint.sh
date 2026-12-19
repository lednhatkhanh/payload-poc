#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "ERROR: RUN_MIGRATIONS=true requires DATABASE_URL to be set." >&2
    exit 1
  fi

  if [ -x /app/apps/cms/node_modules/.bin/payload ]; then
    echo "Running Payload CMS database migrations via CLI..."
    (cd /app/apps/cms && ./node_modules/.bin/payload migrate)
    echo "Database migrations complete."
  elif [ -x /app/node_modules/.bin/payload ]; then
    echo "Running Payload CMS database migrations via CLI..."
    (cd /app/apps/cms && /app/node_modules/.bin/payload migrate)
    echo "Database migrations complete."
  else
    # Standalone Next.js runtime omits the Payload CLI/tsx toolchain to keep the image small.
    # apps/cms/src/payload.config.ts sets `prodMigrations: migrations`, so Payload runs
    # pending migrations automatically when the production server initializes.
    echo "Payload CLI not present in standalone image; migrations will execute via prodMigrations on server startup."
  fi
fi

exec "$@"
