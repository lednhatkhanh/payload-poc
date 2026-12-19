import { extractRelationId } from '../lib/relations.ts';

export type GlobalRole = 'global-admin' | 'global-reviewer';
export type TenantRole = 'country-admin' | 'editor' | 'reviewer';

type TenantMembership = {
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
  tenants?: readonly TenantMembership[] | null;
};

type UserLike = UserWithRoles | McpApiKeyLike | null | undefined;

function isUserWithRoles(user: UserLike): user is UserWithRoles {
  return Boolean(user && user.collection !== 'payload-mcp-api-keys');
}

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
