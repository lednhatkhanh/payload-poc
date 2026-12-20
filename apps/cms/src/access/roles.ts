import type { Where } from 'payload';
import { extractRelationId } from '../lib/relations.ts';

export type GlobalRole = 'global-admin' | 'global-editor' | 'global-reviewer' | 'global-translator';
export type TenantRole = 'editor' | 'reviewer' | 'translator';

type UserTenantEntry = {
  roles?: readonly string[] | null;
  tenant?: unknown;
};

type McpApiKeyLike = {
  collection: 'payload-mcp-api-keys';
};

export type UserWithRoles = {
  allowedLocales?: readonly string[] | null;
  collection?: 'users' | (string & {});
  globalRoles?: readonly string[] | null;
  id?: number | string;
  tenants?: readonly UserTenantEntry[] | null;
};

export type UserLike = UserWithRoles | McpApiKeyLike | null | undefined;

const VALID_TENANT_ROLES: ReadonlySet<TenantRole> = new Set(['editor', 'reviewer', 'translator']);
const EDITOR_TENANT_ROLES: ReadonlySet<TenantRole> = new Set(['editor']);
const REVIEWER_TENANT_ROLES: ReadonlySet<TenantRole> = new Set(['reviewer']);
const TRANSLATOR_TENANT_ROLES: ReadonlySet<TenantRole> = new Set(['translator']);

/**
 * Type guard narrowing an authenticated user record away from MCP API key principals.
 */
export function isUserWithRoles(user: UserLike): user is UserWithRoles {
  return Boolean(user && user.collection !== 'payload-mcp-api-keys');
}

/**
 * Returns true if the authenticated user holds the `global-admin` role.
 */
export function isGlobalAdmin(user: UserLike): boolean {
  return isUserWithRoles(user) && Boolean(user.globalRoles?.includes('global-admin'));
}

/**
 * Returns true if the authenticated user holds the `global-editor` role.
 */
export function isGlobalEditor(user: UserLike): boolean {
  return isUserWithRoles(user) && Boolean(user.globalRoles?.includes('global-editor'));
}

/**
 * Returns true if the authenticated user holds the `global-reviewer` role.
 */
export function isGlobalReviewer(user: UserLike): boolean {
  return isUserWithRoles(user) && Boolean(user.globalRoles?.includes('global-reviewer'));
}

/**
 * Returns true if the authenticated user holds the `global-translator` role.
 */
export function isGlobalTranslator(user: UserLike): boolean {
  return isUserWithRoles(user) && Boolean(user.globalRoles?.includes('global-translator'));
}

/**
 * Determines whether a user has cross-tenant visibility across Global + all 26 Country tenants.
 * Use strictly for tenant visibility (`multiTenantPlugin` and dashboard scope labels) — never for
 * review, publish, job queueing, audit log, or form-submission authorization.
 */
export function hasGlobalTenantAccess(user: UserLike): boolean {
  return (
    isGlobalAdmin(user) ||
    isGlobalEditor(user) ||
    isGlobalReviewer(user) ||
    isGlobalTranslator(user)
  );
}

/**
 * Returns the tenant roles assigned to the user for the given tenant ID.
 */
export function getUserTenantRoles(
  user: UserLike,
  tenantId: number | string | null | undefined,
): TenantRole[] {
  if (
    !isUserWithRoles(user) ||
    !Array.isArray(user.tenants) ||
    !user.tenants.length ||
    tenantId === null ||
    tenantId === undefined
  ) {
    return [];
  }

  const targetId = String(tenantId);
  const roles = new Set<TenantRole>();

  for (const entry of user.tenants) {
    const entryTenantId = extractRelationId(entry?.tenant);
    if (entryTenantId !== null && String(entryTenantId) === targetId && entry?.roles) {
      for (const role of entry.roles) {
        if (VALID_TENANT_ROLES.has(role as TenantRole)) {
          roles.add(role as TenantRole);
        }
      }
    }
  }

  return [...roles];
}

/**
 * Returns deduplicated tenant IDs where the user holds at least one of the specified tenant roles.
 */
export function getTenantIdsWithRoles(
  user: UserLike,
  allowedRoles: ReadonlySet<TenantRole>,
): (number | string)[] {
  if (
    !isUserWithRoles(user) ||
    !Array.isArray(user.tenants) ||
    !user.tenants.length ||
    allowedRoles.size === 0
  ) {
    return [];
  }

  const seen = new Set<string>();
  const tenantIds: (number | string)[] = [];

  for (const entry of user.tenants) {
    const entryTenantId = extractRelationId(entry?.tenant);
    const entryRoles = entry?.roles;
    if (
      entryTenantId !== null &&
      Array.isArray(entryRoles) &&
      entryRoles.some((role) => allowedRoles.has(role as TenantRole)) &&
      !seen.has(String(entryTenantId))
    ) {
      seen.add(String(entryTenantId));
      tenantIds.push(entryTenantId);
    }
  }

  return tenantIds;
}

/**
 * Returns all tenant IDs where the user holds the `editor` role.
 */
export function getEditableTenantIds(user: UserLike): (number | string)[] {
  return getTenantIdsWithRoles(user, EDITOR_TENANT_ROLES);
}

/**
 * Returns all tenant IDs where the user holds the `reviewer` role.
 */
export function getReviewableTenantIds(user: UserLike): (number | string)[] {
  return getTenantIdsWithRoles(user, REVIEWER_TENANT_ROLES);
}

/**
 * Returns all tenant IDs where the user holds the `translator` role.
 */
export function getTranslatableTenantIds(user: UserLike): (number | string)[] {
  return getTenantIdsWithRoles(user, TRANSLATOR_TENANT_ROLES);
}

/**
 * Returns true if the user can author/edit content and operational records for a tenant.
 */
export function canEditTenant(
  user: UserLike,
  tenantId: number | string | null | undefined,
): boolean {
  if (!isUserWithRoles(user)) {
    return false;
  }
  if (isGlobalAdmin(user) || isGlobalEditor(user)) {
    return true;
  }
  return getUserTenantRoles(user, tenantId).includes('editor');
}

/**
 * Returns true if the user can review, approve, request changes, or publish content for a tenant.
 */
export function canReviewTenant(
  user: UserLike,
  tenantId: number | string | null | undefined,
): boolean {
  if (!isUserWithRoles(user)) {
    return false;
  }
  if (isGlobalAdmin(user) || isGlobalReviewer(user)) {
    return true;
  }
  return getUserTenantRoles(user, tenantId).includes('reviewer');
}

/**
 * Returns true if the user can translate localized fields for a tenant.
 */
export function canTranslateTenant(
  user: UserLike,
  tenantId: number | string | null | undefined,
): boolean {
  if (!isUserWithRoles(user)) {
    return false;
  }
  if (isGlobalAdmin(user) || isGlobalTranslator(user)) {
    return true;
  }
  return getUserTenantRoles(user, tenantId).includes('translator');
}

/**
 * Returns true if the user is permitted to translate the given single locale code.
 * Fails closed for missing, empty, or `'all'` locales when not a `global-admin`.
 */
export function canTranslateLocale(user: UserLike, locale: string | undefined): boolean {
  if (isGlobalAdmin(user)) {
    return true;
  }
  return (
    isUserWithRoles(user) &&
    typeof locale === 'string' &&
    locale.length > 0 &&
    locale !== 'all' &&
    Array.isArray(user.allowedLocales) &&
    user.allowedLocales.includes(locale)
  );
}

/**
 * Returns true if the user holds only translator privileges (no admin, editor, or reviewer roles
 * globally or on any assigned tenant).
 */
export function isTranslatorOnly(user: UserLike): boolean {
  if (!isUserWithRoles(user)) {
    return false;
  }
  if (isGlobalAdmin(user) || isGlobalEditor(user) || isGlobalReviewer(user)) {
    return false;
  }
  if (getEditableTenantIds(user).length > 0 || getReviewableTenantIds(user).length > 0) {
    return false;
  }
  return isGlobalTranslator(user) || getTranslatableTenantIds(user).length > 0;
}

/**
 * Builds a Payload access result granting full access to `global-admin` and listed global roles,
 * or tenant-filtered `Where` constraints for users holding any listed tenant role.
 */
export function buildTenantScopedAccess(
  user: UserLike,
  options: {
    allowGlobalRoles?: readonly GlobalRole[];
    allowTenantRoles?: readonly TenantRole[];
  },
): boolean | Where {
  if (!isUserWithRoles(user)) {
    return false;
  }
  if (isGlobalAdmin(user)) {
    return true;
  }
  if (options.allowGlobalRoles?.some((role) => Boolean(user.globalRoles?.includes(role)))) {
    return true;
  }
  const tenantIds = getTenantIdsWithRoles(user, new Set(options.allowTenantRoles ?? []));
  if (tenantIds.length === 0) {
    return false;
  }
  return {
    tenant: {
      in: tenantIds,
    },
  };
}
