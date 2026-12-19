import type { PayloadRequest } from 'payload';
import { extractRelationId } from './relations.ts';

export type PreviewableCollectionSlug = 'news' | 'pages';

export type PreviewPathInput = {
  collectionSlug: PreviewableCollectionSlug;
  docSlug: string;
  isGlobal: boolean;
  locale: string;
  tenantSlug?: string;
};

export type LivePreviewUrlInput = {
  collectionSlug?: string;
  data: Record<string, unknown>;
  locale: string;
  previewSecret?: string;
  req?: PayloadRequest;
  webOrigin?: string;
};

export type AuthCookieOptions = {
  sameSite: 'Lax' | 'None';
  secure: boolean;
};

function normalizeOrigin(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

function normalizeSlug(rawSlug: string): string {
  return rawSlug.trim().replace(/^\/+|\/+$/g, '');
}

export function resolveCmsServerUrl(env: NodeJS.ProcessEnv = process.env): string {
  return normalizeOrigin(env.CMS_URL ?? env.NEXT_PUBLIC_CMS_URL ?? 'http://localhost:3001');
}

export function resolveWebOrigin(env: NodeJS.ProcessEnv = process.env): string {
  return normalizeOrigin(env.WEB_URL ?? 'http://localhost:3000');
}

/**
 * Returns the allowed CORS / CSRF origins for the Payload CMS server.
 * Includes localhost/127.0.0.1 variants in non-production for seamless local cross-app preview.
 */
export function resolveAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const origins = new Set<string>([resolveWebOrigin(env)]);
  if (env.NODE_ENV !== 'production') {
    for (const origin of Array.from(origins)) {
      if (origin.startsWith('http://localhost:')) {
        origins.add(origin.replace('http://localhost:', 'http://127.0.0.1:'));
      } else if (origin.startsWith('http://127.0.0.1:')) {
        origins.add(origin.replace('http://127.0.0.1:', 'http://localhost:'));
      }
    }
  }
  return Array.from(origins);
}

/**
 * Environment-aware auth cookie attributes supporting cross-site Live Preview iframes
 * over HTTPS (`SameSite=None; Secure`) and plain HTTP local development (`SameSite=Lax`).
 */
export function resolveAuthCookieOptions(
  env: Record<string, string | undefined> = process.env,
): AuthCookieOptions {
  const isProduction = env.NODE_ENV === 'production';
  const cmsUrl = env.CMS_URL ?? env.NEXT_PUBLIC_CMS_URL ?? '';
  const isHttps = cmsUrl.startsWith('https://');
  if (isProduction && isHttps) {
    return { sameSite: 'None', secure: true };
  }
  return { sameSite: 'Lax', secure: false };
}

/**
 * Builds the tenant- and locale-aware frontend path for a Page or News document.
 */
export function buildPreviewPath({
  collectionSlug,
  docSlug,
  isGlobal,
  locale,
  tenantSlug,
}: PreviewPathInput): string {
  const cleanSlug = normalizeSlug(docSlug);
  const cleanLocale = locale.trim() || 'en';
  const resolvedTenantSlug = normalizeSlug(tenantSlug ?? (isGlobal ? 'global' : ''));

  if (collectionSlug === 'news') {
    if (!isGlobal && resolvedTenantSlug && resolvedTenantSlug !== 'global') {
      return `/${cleanLocale}/local-information/${resolvedTenantSlug}/news/${cleanSlug}`;
    }
    return `/${cleanLocale}/newsroom/${resolvedTenantSlug || 'global'}/${cleanSlug}`;
  }

  if (!isGlobal && resolvedTenantSlug && resolvedTenantSlug !== 'global') {
    if (!cleanSlug || cleanSlug === 'home') {
      return `/${cleanLocale}/local-information/${resolvedTenantSlug}`;
    }
    return `/${cleanLocale}/local-information/${resolvedTenantSlug}/${cleanSlug}`;
  }

  if (!cleanSlug || cleanSlug === 'home') {
    return `/${cleanLocale}`;
  }
  return `/${cleanLocale}/${cleanSlug}`;
}

export async function resolveTenantMeta(
  tenantValue: unknown,
  req?: PayloadRequest,
): Promise<{ isGlobal: boolean; tenantSlug?: string }> {
  if (tenantValue && typeof tenantValue === 'object') {
    const record = tenantValue as { isGlobal?: unknown; slug?: unknown };
    if (typeof record.slug === 'string' && record.slug.length > 0) {
      return {
        isGlobal: record.isGlobal === true || record.slug === 'global',
        tenantSlug: record.slug,
      };
    }
  }

  const tenantId = extractRelationId(tenantValue);
  if (tenantId !== null && req?.payload) {
    try {
      const tenant = await req.payload.findByID({
        collection: 'tenants',
        depth: 0,
        id: tenantId,
        overrideAccess: true,
        req,
      });
      if (tenant) {
        return {
          isGlobal: tenant.isGlobal === true || tenant.slug === 'global',
          tenantSlug: tenant.slug,
        };
      }
    } catch {
      return { isGlobal: true };
    }
  }

  return { isGlobal: true };
}

function isPreviewableCollection(slug: string | undefined): slug is PreviewableCollectionSlug {
  return slug === 'pages' || slug === 'news';
}

/**
 * Generates the Payload Admin Live Preview URL routed through the Web app's `/api/draft` handler.
 */
export async function buildLivePreviewUrl({
  collectionSlug,
  data,
  locale,
  previewSecret,
  req,
  webOrigin,
}: LivePreviewUrlInput): Promise<string | undefined> {
  if (!isPreviewableCollection(collectionSlug)) {
    return undefined;
  }

  const rawSlug = typeof data.slug === 'string' ? data.slug : '';
  const cleanSlug = normalizeSlug(rawSlug);
  if (!cleanSlug) {
    return undefined;
  }

  const secret = previewSecret ?? process.env.DRAFT_PREVIEW_SECRET;
  if (!secret) {
    return undefined;
  }

  const { isGlobal, tenantSlug } = await resolveTenantMeta(data.tenant, req);
  const path = buildPreviewPath({
    collectionSlug,
    docSlug: cleanSlug,
    isGlobal,
    locale,
    tenantSlug,
  });

  const origin = normalizeOrigin(webOrigin ?? resolveWebOrigin());
  const url = new URL('/api/draft', origin);
  url.searchParams.set('path', path);
  url.searchParams.set('previewSecret', secret);
  return url.toString();
}
