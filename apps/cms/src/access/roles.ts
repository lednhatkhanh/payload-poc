export type GlobalRole = 'global-admin' | 'global-reviewer';
export type TenantRole = 'country-admin' | 'editor' | 'reviewer';

type UserLike =
  | {
      globalRoles?: readonly string[] | null;
      id?: number | string;
    }
  | null
  | undefined;

/**
 * Returns true if the authenticated user holds the `global-admin` role.
 */
export function isGlobalAdmin(user: UserLike): boolean {
  return Boolean(user?.globalRoles?.includes('global-admin'));
}

/**
 * Returns true if the authenticated user holds the `global-reviewer` role.
 */
export function isGlobalReviewer(user: UserLike): boolean {
  return Boolean(user?.globalRoles?.includes('global-reviewer'));
}

/**
 * Determines whether a user has cross-tenant visibility across Global + all 26 Country tenants.
 */
export function hasGlobalTenantAccess(user: UserLike): boolean {
  return isGlobalAdmin(user) || isGlobalReviewer(user);
}
