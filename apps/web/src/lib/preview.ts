import crypto from 'node:crypto';

export const REVALIDATION_SIGNATURE_HEADER = 'x-revalidation-signature';

function normalizeOrigin(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

/**
 * Resolves the server-side CMS origin (e.g. internal K8s service DNS or local port 3001).
 */
export function resolveCmsOrigin(env: NodeJS.ProcessEnv = process.env): string {
  return normalizeOrigin(env.CMS_URL ?? env.NEXT_PUBLIC_CMS_URL ?? 'http://127.0.0.1:3001');
}

/**
 * Resolves the browser-facing CMS origin used for Live Preview `postMessage` origin verification.
 */
export function resolvePublicCmsOrigin(env: NodeJS.ProcessEnv = process.env): string {
  return normalizeOrigin(env.NEXT_PUBLIC_CMS_URL ?? env.CMS_URL ?? 'http://localhost:3001');
}

/**
 * Constant-time string equality check using SHA-256 digests so neither content nor length leaks.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Verifies an HMAC-SHA256 `X-Revalidation-Signature` header (`sha256=<hex>` or raw `<hex>`).
 */
export function verifyRevalidationSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!secret || !signatureHeader) {
    return false;
  }

  const trimmed = signatureHeader.trim();
  const providedHex = trimmed.startsWith('sha256=') ? trimmed.slice('sha256='.length) : trimmed;
  if (!providedHex || !/^[a-fA-F0-9]+$/.test(providedHex)) {
    return false;
  }

  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return timingSafeEqualStrings(providedHex.toLowerCase(), expectedHex.toLowerCase());
}

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a value is a safe relative internal path starting with a single `/`.
 */
export function isSafeInternalPath(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (
    !trimmed ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    hasControlChar(trimmed)
  ) {
    return false;
  }

  try {
    const parsed = new URL(trimmed, 'http://internal.local');
    return parsed.origin === 'http://internal.local';
  } catch {
    return false;
  }
}

/**
 * Normalizes a redirect target to a safe relative internal path, falling back when unsafe.
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined, fallback = '/en'): string {
  if (!isSafeInternalPath(rawPath)) {
    return fallback;
  }
  const parsed = new URL(rawPath.trim(), 'http://internal.local');
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function isValidCacheTag(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 256;
}
