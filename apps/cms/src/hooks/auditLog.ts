import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionAfterLoginHook,
  PayloadRequest,
} from 'payload';
import { extractRelationId } from '../lib/relations.ts';

const AUDIT_LOGS_SLUG = 'audit-logs';
const SKIP_AUDIT_LOG_CONTEXT_KEY = 'skipAuditLog';
const REDACTED_VALUE = '[REDACTED]';
const CIRCULAR_MARKER = '[CIRCULAR]';
const TRUNCATED_MARKER = '[TRUNCATED]';
const DEFAULT_MAX_DEPTH = 6;

const SENSITIVE_KEY_SUBSTRINGS = [
  'password',
  'salt',
  'hash',
  'token',
  'apikey',
  'secret',
  'authorization',
  'cookie',
  'privatekey',
  'credential',
] as const;

const SENSITIVE_EXACT_KEYS = new Set([
  'sessions',
  'loginattempts',
  'lockuntil',
  'resetpasswordtoken',
  'resetpasswordexpiration',
  'resetpasswordrequestedat',
  'setcookie',
]);

type AuditAction = 'create' | 'update' | 'delete' | 'login';

type SanitizeOptions = {
  collectionSlug?: string;
  maxDepth?: number;
};

type AuditHooks = {
  afterChange: CollectionAfterChangeHook;
  afterDelete: CollectionAfterDeleteHook;
  afterLogin: CollectionAfterLoginHook;
};

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (SENSITIVE_EXACT_KEYS.has(normalized)) {
    return true;
  }
  return SENSITIVE_KEY_SUBSTRINGS.some((fragment) => normalized.includes(fragment));
}

function redactSubmissionDataArray(items: unknown[]): unknown[] {
  return items.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return REDACTED_VALUE;
    }

    const entry = item as Record<string, unknown>;
    const sanitizedEntry: Record<string, unknown> = {};
    if (typeof entry.field === 'string') {
      sanitizedEntry.field = entry.field;
    }
    sanitizedEntry.value = REDACTED_VALUE;
    return sanitizedEntry;
  });
}

function sanitizeRecursive(
  value: unknown,
  seen: WeakSet<object>,
  depth: number,
  maxDepth: number,
  key?: string,
): unknown {
  if (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'string'
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value !== 'object') {
    return undefined;
  }

  if (seen.has(value)) {
    return CIRCULAR_MARKER;
  }

  if (depth >= maxDepth) {
    return TRUNCATED_MARKER;
  }

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      if (key === 'submissionData') {
        return redactSubmissionDataArray(value);
      }
      return value.map((item) => {
        const sanitized = sanitizeRecursive(item, seen, depth + 1, maxDepth);
        return sanitized === undefined ? null : sanitized;
      });
    }

    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};

    for (const [entryKey, entryValue] of Object.entries(record)) {
      if (isSensitiveKey(entryKey)) {
        continue;
      }

      const sanitized = sanitizeRecursive(entryValue, seen, depth + 1, maxDepth, entryKey);
      if (sanitized !== undefined) {
        result[entryKey] = sanitized;
      }
    }

    return result;
  } finally {
    seen.delete(value);
  }
}

/**
 * Recursively strips sensitive secret keys, redacts `submissionData` PII values,
 * guards against circular references, and caps nesting depth for audit log metadata.
 */
export function sanitizeAuditMetadata(value: unknown, options?: SanitizeOptions): unknown {
  const maxDepth = options?.maxDepth ?? DEFAULT_MAX_DEPTH;
  const seen = new WeakSet<object>();
  return sanitizeRecursive(value, seen, 0, maxDepth);
}

function resolveAuditTenant(
  collectionSlug: string,
  doc: unknown,
  action: AuditAction,
): number | string | null {
  if (!doc || typeof doc !== 'object') {
    return null;
  }

  const record = doc as Record<string, unknown>;

  if (collectionSlug === 'tenants') {
    // Inside `tenants.afterDelete` the tenant row no longer exists in Postgres, so
    // writing its ID to the `tenant` FK would fail the constraint and roll back deletion.
    if (action === 'delete') {
      return null;
    }
    return extractRelationId(record.id);
  }

  if (collectionSlug === 'users') {
    const memberships = record.tenants;
    if (Array.isArray(memberships) && memberships.length === 1) {
      const only = memberships[0] as { tenant?: unknown } | undefined;
      return extractRelationId(only?.tenant);
    }
    return null;
  }

  return extractRelationId(record.tenant);
}

function getChangedFieldNames(previousDoc: unknown, doc: unknown): string[] {
  if (!previousDoc || typeof previousDoc !== 'object' || !doc || typeof doc !== 'object') {
    return [];
  }

  const prev = previousDoc as Record<string, unknown>;
  const curr = doc as Record<string, unknown>;
  const keys = new Set([...Object.keys(prev), ...Object.keys(curr)]);
  const changed: string[] = [];

  for (const key of keys) {
    if (key === 'updatedAt' || isSensitiveKey(key)) {
      continue;
    }
    if (JSON.stringify(prev[key]) !== JSON.stringify(curr[key])) {
      changed.push(key);
    }
  }

  return changed.toSorted();
}

function toNumericOrUndefined(id: number | string | null): number | undefined {
  if (typeof id === 'number') {
    return id;
  }
  return undefined;
}

async function writeAuditEntry(args: {
  action: AuditAction;
  actor: number | string | null;
  actorEmail: string | null;
  collectionSlug: string;
  documentId: string;
  metadata: Record<string, unknown>;
  req: PayloadRequest;
  tenant: number | string | null;
}): Promise<void> {
  const { action, actor, actorEmail, collectionSlug, documentId, metadata, req, tenant } = args;

  if (collectionSlug === AUDIT_LOGS_SLUG || req.context?.[SKIP_AUDIT_LOG_CONTEXT_KEY] === true) {
    return;
  }

  const safeActor =
    collectionSlug === 'users' &&
    action === 'delete' &&
    actor !== null &&
    String(actor) === documentId
      ? null
      : actor;

  await req.payload.create({
    collection: AUDIT_LOGS_SLUG,
    overrideAccess: true,
    req,
    context: {
      [SKIP_AUDIT_LOG_CONTEXT_KEY]: true,
    },
    data: {
      action,
      targetCollection: collectionSlug,
      documentId,
      actor: toNumericOrUndefined(safeActor),
      actorEmail: actorEmail ?? undefined,
      tenant: toNumericOrUndefined(tenant),
      metadata,
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Creates reusable append-only audit hooks (`afterChange`, `afterDelete`, `afterLogin`)
 * for a Payload collection. Does not attach any read hooks to avoid write amplification.
 */
export function createAuditHooks(collectionSlug: string): AuditHooks {
  const afterChange: CollectionAfterChangeHook = async ({ doc, operation, previousDoc, req }) => {
    const action: AuditAction = operation === 'create' ? 'create' : 'update';
    const documentId = String((doc as { id?: number | string } | undefined)?.id ?? '');
    const actorEmail =
      req.user && 'email' in req.user && typeof req.user.email === 'string' ? req.user.email : null;
    const tenant = resolveAuditTenant(collectionSlug, doc, action);

    const metadata: Record<string, unknown> = {
      operation: action,
      data: sanitizeAuditMetadata(doc, { collectionSlug }),
    };

    if (action === 'update') {
      metadata.changedFields = getChangedFieldNames(previousDoc, doc);
    }

    await writeAuditEntry({
      action,
      actor: extractRelationId(req.user),
      actorEmail,
      collectionSlug,
      documentId,
      metadata,
      req,
      tenant,
    });

    return doc;
  };

  const afterDelete: CollectionAfterDeleteHook = async ({ doc, id, req }) => {
    const documentId = String((doc as { id?: number | string } | undefined)?.id ?? id);
    const actorEmail =
      req.user && 'email' in req.user && typeof req.user.email === 'string' ? req.user.email : null;
    const tenant = resolveAuditTenant(collectionSlug, doc, 'delete');

    await writeAuditEntry({
      action: 'delete',
      actor: extractRelationId(req.user),
      actorEmail,
      collectionSlug,
      documentId,
      metadata: {
        operation: 'delete',
        data: sanitizeAuditMetadata(doc, { collectionSlug }),
      },
      req,
      tenant,
    });

    return doc;
  };

  const afterLogin: CollectionAfterLoginHook = async ({ req, user }) => {
    const documentId = String((user as { id?: number | string } | undefined)?.id ?? '');
    const actorEmail =
      typeof (user as { email?: unknown } | undefined)?.email === 'string'
        ? (user as { email: string }).email
        : null;
    const tenant = resolveAuditTenant(collectionSlug, user, 'login');

    await writeAuditEntry({
      action: 'login',
      actor: extractRelationId(user),
      actorEmail,
      collectionSlug,
      documentId,
      metadata: {
        operation: 'login',
        data: sanitizeAuditMetadata(user, { collectionSlug }),
      },
      req,
      tenant,
    });

    return user;
  };

  return {
    afterChange,
    afterDelete,
    afterLogin,
  };
}
