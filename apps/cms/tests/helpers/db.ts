import { Client } from 'pg';

const DEFAULT_TEST_DB_NAME = 'payload_test_t2';

function getDatabaseName(): string {
  const dbName = process.env.TEST_DB_NAME ?? DEFAULT_TEST_DB_NAME;
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid TEST_DB_NAME "${dbName}": only alphanumeric and underscore allowed.`);
  }
  return dbName;
}

/**
 * Returns the isolated Postgres connection URL for CMS integration tests.
 * Defaults to `payload_test_t2` and allows override via `TEST_DATABASE_URL` or `TEST_DB_NAME`.
 */
export function getTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }
  const host = process.env.POSTGRES_HOST ?? '127.0.0.1';
  const port = process.env.POSTGRES_PORT ?? '5432';
  const user = process.env.POSTGRES_USER ?? 'postgres';
  const password = process.env.POSTGRES_PASSWORD ?? 'postgres';
  const dbName = getDatabaseName();
  return `postgresql://${user}:${password}@${host}:${port}/${dbName}`;
}

/**
 * Ensures the target test database exists in PostgreSQL, creating it if missing.
 */
export async function ensureTestDatabase(): Promise<void> {
  const targetUrl = new URL(getTestDatabaseUrl());
  const targetDb = targetUrl.pathname.replace(/^\//, '');
  if (!/^[a-zA-Z0-9_]+$/.test(targetDb)) {
    throw new Error(`Invalid test database name "${targetDb}".`);
  }

  const adminUrl = new URL(targetUrl.toString());
  adminUrl.pathname = '/postgres';

  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const existing = await client.query<{ exists: number }>(
      'SELECT 1 AS exists FROM pg_database WHERE datname = $1',
      [targetDb],
    );
    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE "${targetDb}"`);
    }
  } finally {
    await client.end();
  }
}
