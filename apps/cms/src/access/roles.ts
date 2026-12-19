import { extractRelationId } from '../lib/relations.ts';

export type GlobalRole = 'global-admin' | 'global-reviewer';
export type TenantRole = 'country-admin' | 'editor' | 'reviewer';

type UserTenantEntry = {
  roles?: readonly string[] | null;
  tenant?: unknown;
};

type McpApiKeyLike = {
  collection: 'payload-mcp-api-keys';
};

type UserWithRoles = {
  collection?: 'users' | (string & {});
  globalRoles?: readonly string[] | null;
  id?: number | string;
  tenants?: readonly UserTenantEntry[] | null;
};

export type UserLike = UserWithRoles | McpApiKeyLike | null | undefined;

function isUserWithRoles(user: UserLike): user is UserWithRoles {
  return Boolean(user && user.collection !== 'payload-mcp-api-keys');
}

const REVIEWER_TENANT_ROLES: ReadonlySet<string> = new Set(['country-admin', 'reviewer']);
const VALID_TENANT_ROLES: ReadonlySet<string> = new Set(['country-admin', 'editor', 'reviewer']);

/**
 * Returns true if the authenticated user holds the `global-admin` role.
 */
export function isGlobalAdmin(user: UserLike): boolean {
  return isUserWithRoles(user) && Boolean(user.globalRoles?.includes('global-admin'));
}

/**
 * Returns true if the authenticated user holds the `global-reviewer` role.
 */
export function isGlobalReviewer(user: UserLike): boolean {
  return isUserWithRoles(user) && Boolean(user.globalRoles?.includes('global-reviewer'));
}

/**
 * Determines whether a user has cross-tenant visibility across Global + all 26 Country tenants.
 */
export function hasGlobalTenantAccess(user: UserLike): boolean {
  return isGlobalAdmin(user) || isGlobalReviewer(user);
}

/**
 * Returns deduplicated tenant IDs where the user holds the `country-admin` role.
 */
export function getCountryAdminTenantIds(user: UserLike): (number | string)[] {
  if (!isUserWithRoles(user) || !Array.isArray(user.tenants) || !user.tenants.length) {
    return [];
  }

  const seen = new Set<number | string>();
  const tenantIds: (number | string)[] = [];

  for (const membership of user.tenants) {
    if (!membership?.roles?.includes('country-admin')) {
      continue;
    }
    const tenantId = extractRelationId(membership.tenant);
    if (tenantId !== null && !seen.has(tenantId)) {
      seen.add(tenantId);
      tenantIds.push(tenantId);
    }
  }

  return tenantIds;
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
        if (VALID_TENANT_ROLES.has(role)) {
          roles.add(role as TenantRole);
        }
      }
    }
  }

  return [...roles];
}

/**
 * Returns all tenant IDs where the user holds a review-capable role (`country-admin` or `reviewer`).
 */
export function getUserReviewableTenantIds(user: UserLike): (number | string)[] {
  if (!isUserWithRoles(user) || !Array.isArray(user.tenants) || !user.tenants.length) {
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
      entryRoles.some((role) => REVIEWER_TENANT_ROLES.has(role)) &&
      !seen.has(String(entryTenantId))
    ) {
      seen.add(String(entryTenantId));
      tenantIds.push(entryTenantId);
    }
  }

  return tenantIds;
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
  if (hasGlobalTenantAccess(user)) {
    return true;
  }
  const roles = getUserTenantRoles(user, tenantId);
  return roles.some((role) => REVIEWER_TENANT_ROLES.has(role));
}

/**
 * Returns true if the user only holds the `editor` role for the given tenant (or across all
 * assigned tenants when no specific tenant ID is provided), without reviewer or admin privileges.
 */
export function isCountryEditorOnly(
  user: UserLike,
  tenantId: number | string | null | undefined,
): boolean {
  if (!isUserWithRoles(user) || hasGlobalTenantAccess(user)) {
    return false;
  }
  if (tenantId !== null && tenantId !== undefined) {
    const roles = getUserTenantRoles(user, tenantId);
    return roles.includes('editor') && !roles.some((role) => REVIEWER_TENANT_ROLES.has(role));
  }
  const hasAnyEditorRole =
    Array.isArray(user.tenants) && user.tenants.some((entry) => entry?.roles?.includes('editor'));
  return hasAnyEditorRole && getUserReviewableTenantIds(user).length === 0;
}
