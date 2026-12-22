const VERIFY_FULL_SSL_MODES = new Set(['prefer', 'require', 'verify-ca']);

/**
 * Normalizes Postgres connection strings so `pg-connection-string` does not emit
 * SSL mode deprecation warnings when `sslmode=prefer|require|verify-ca` is used
 * without `uselibpqcompat=true`.
 */
export function normalizeDatabaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return rawUrl;
  }

  if (parsed.searchParams.get('uselibpqcompat')?.toLowerCase() === 'true') {
    return rawUrl;
  }

  const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
  if (!sslMode || !VERIFY_FULL_SSL_MODES.has(sslMode)) {
    return rawUrl;
  }

  parsed.searchParams.set('sslmode', 'verify-full');
  return parsed.toString();
}
