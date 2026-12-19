import crypto from 'node:crypto';
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload';
import {
  buildPreviewPath,
  type PreviewableCollectionSlug,
  resolveTenantMeta,
  resolveWebOrigin,
} from '../lib/preview.ts';

const SUPPORTED_LOCALES = ['en', 'vi', 'ja'] as const;

export const REVALIDATION_SIGNATURE_HEADER = 'X-Revalidation-Signature';

export type RevalidationOperation = 'create' | 'delete' | 'update';

export type RevalidationTargets = {
  paths: string[];
  tags: string[];
};

export type RevalidationWebhookPayload = RevalidationTargets & {
  collection: PreviewableCollectionSlug;
  id: number | string;
  isGlobal: boolean;
  operation: RevalidationOperation;
  slug: string;
  tenantSlug?: string;
  timestamp: string;
};

export type DispatchRevalidationInput = {
  collection: PreviewableCollectionSlug;
  fetchImpl?: typeof globalThis.fetch;
  id: number | string;
  isGlobal: boolean;
  operation: RevalidationOperation;
  secret?: string;
  slug: string;
  tenantSlug?: string;
  webUrl?: string;
};

type RevalidatableDoc = {
  _status?: string;
  id: number | string;
  published?: boolean | null;
  slug?: string | null;
  tenant?: unknown;
};

/**
 * Computes the `sha256=<hex>` HMAC signature for a serialized revalidation webhook body.
 */
export function signRevalidationPayload(rawBody: string, secret: string): string {
  const digest = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${digest}`;
}

/**
 * Computes the affected Next.js cache tags and paths across all supported locales.
 */
export function buildRevalidationTargets({
  collection,
  isGlobal,
  slug,
  tenantSlug,
}: {
  collection: PreviewableCollectionSlug;
  isGlobal: boolean;
  slug: string;
  tenantSlug?: string;
}): RevalidationTargets {
  const cleanSlug = slug.trim().replace(/^\/+|\/+$/g, '');
  const resolvedTenant = (tenantSlug ?? (isGlobal ? 'global' : '')).trim();
  const tags = new Set<string>([collection]);
  const paths = new Set<string>();

  if (resolvedTenant) {
    tags.add(`${collection}:${resolvedTenant}`);
    if (cleanSlug) {
      tags.add(`${collection}:${resolvedTenant}:${cleanSlug}`);
    }
  }

  for (const locale of SUPPORTED_LOCALES) {
    if (cleanSlug) {
      paths.add(
        buildPreviewPath({
          collectionSlug: collection,
          docSlug: cleanSlug,
          isGlobal,
          locale,
          tenantSlug: resolvedTenant || undefined,
        }),
      );
    }

    if (collection === 'news') {
      paths.add(`/${locale}/newsroom`);
      if (resolvedTenant && cleanSlug) {
        paths.add(`/${locale}/newsroom/${resolvedTenant}/${cleanSlug}`);
      }
      if (!isGlobal && resolvedTenant && resolvedTenant !== 'global') {
        paths.add(`/${locale}/local-information/${resolvedTenant}`);
      }
    } else if (!isGlobal && resolvedTenant && resolvedTenant !== 'global') {
      paths.add(`/${locale}/local-information/${resolvedTenant}`);
    }
  }

  return {
    paths: Array.from(paths),
    tags: Array.from(tags),
  };
}

function isAutosaveRequest(req?: PayloadRequest): boolean {
  const autosave = req?.query?.autosave;
  return autosave === true || autosave === 'true' || autosave === '1';
}

function shouldSkipRevalidation({
  context,
  doc,
  req,
}: {
  context?: Record<string, unknown>;
  doc: RevalidatableDoc;
  req?: PayloadRequest;
}): boolean {
  if (context?.disableRevalidate === true) {
    return true;
  }
  if (isAutosaveRequest(req)) {
    return true;
  }
  if (doc._status === 'draft') {
    return true;
  }
  if (doc.published === false) {
    return true;
  }
  return false;
}

/**
 * Dispatches an HMAC-SHA256 signed POST webhook to the Web app's `/api/revalidate` endpoint.
 */
export async function dispatchRevalidationWebhook({
  collection,
  fetchImpl = globalThis.fetch,
  id,
  isGlobal,
  operation,
  secret = process.env.REVALIDATION_SECRET,
  slug,
  tenantSlug,
  webUrl = resolveWebOrigin(),
}: DispatchRevalidationInput): Promise<boolean> {
  if (!secret || !slug) {
    return false;
  }

  const targets = buildRevalidationTargets({
    collection,
    isGlobal,
    slug,
    tenantSlug,
  });

  const payload: RevalidationWebhookPayload = {
    collection,
    id,
    isGlobal,
    operation,
    paths: targets.paths,
    slug,
    tags: targets.tags,
    tenantSlug,
    timestamp: new Date().toISOString(),
  };

  const rawBody = JSON.stringify(payload);
  const signature = signRevalidationPayload(rawBody, secret);
  const endpoint = `${webUrl.replace(/\/+$/, '')}/api/revalidate`;

  try {
    const response = await fetchImpl(endpoint, {
      body: rawBody,
      headers: {
        'Content-Type': 'application/json',
        [REVALIDATION_SIGNATURE_HEADER]: signature,
      },
      method: 'POST',
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function createRevalidateAfterChangeHook(
  collection: PreviewableCollectionSlug,
): CollectionAfterChangeHook {
  return async ({ context, doc, operation, req }) => {
    const candidate = doc as RevalidatableDoc;
    if (shouldSkipRevalidation({ context, doc: candidate, req })) {
      return doc;
    }
    if (typeof candidate.slug !== 'string' || !candidate.slug.trim()) {
      return doc;
    }

    const { isGlobal, tenantSlug } = await resolveTenantMeta(candidate.tenant, req);
    await dispatchRevalidationWebhook({
      collection,
      id: candidate.id,
      isGlobal,
      operation,
      slug: candidate.slug,
      tenantSlug,
    });

    return doc;
  };
}

export function createRevalidateAfterDeleteHook(
  collection: PreviewableCollectionSlug,
): CollectionAfterDeleteHook {
  return async ({ context, doc, req }) => {
    const candidate = doc as RevalidatableDoc;
    if (shouldSkipRevalidation({ context, doc: candidate, req })) {
      return doc;
    }
    if (typeof candidate.slug !== 'string' || !candidate.slug.trim()) {
      return doc;
    }

    const { isGlobal, tenantSlug } = await resolveTenantMeta(candidate.tenant, req);
    await dispatchRevalidationWebhook({
      collection,
      id: candidate.id,
      isGlobal,
      operation: 'delete',
      slug: candidate.slug,
      tenantSlug,
    });

    return doc;
  };
}
