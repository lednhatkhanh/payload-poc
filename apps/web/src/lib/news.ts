import type { News, Tenant } from '@repo/payload-types';

export type NewsCategory = News['category'];

export const NEWS_CATEGORY_OPTIONS: ReadonlyArray<{ label: string; value: NewsCategory }> = [
  { label: 'Customer Advisory', value: 'advisory' },
  { label: 'Service Update', value: 'service-update' },
  { label: 'Press Release', value: 'press-release' },
  { label: 'Local Notice', value: 'local-notice' },
  { label: 'Sustainability', value: 'sustainability' },
];

const NEWS_CATEGORY_LABELS = new Map<string, string>(
  NEWS_CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);

export function getNewsCategoryLabel(category: NewsCategory): string {
  return NEWS_CATEGORY_LABELS.get(category) ?? category;
}

export type ResolvedNewsTenant = {
  badgeLabel: string;
  id: number | null;
  isGlobal: boolean;
  name: string;
  slug: string | null;
};

/**
 * Resolves a `News.tenant` relation (populated object or numeric ID) using an optional tenant list lookup.
 */
export function resolveNewsTenant(
  tenantRef: News['tenant'],
  tenants: readonly Tenant[] = [],
): ResolvedNewsTenant {
  if (tenantRef && typeof tenantRef === 'object') {
    const isGlobal = Boolean(tenantRef.isGlobal || tenantRef.slug === 'global');
    const badgeLabel = isGlobal
      ? 'Global'
      : tenantRef.countryCode
        ? `${tenantRef.name} (${tenantRef.countryCode})`
        : tenantRef.name;
    return {
      badgeLabel,
      id: tenantRef.id,
      isGlobal,
      name: tenantRef.name,
      slug: tenantRef.slug,
    };
  }

  if (typeof tenantRef === 'number') {
    const matched = tenants.find((tenant) => tenant.id === tenantRef);
    if (matched) {
      return resolveNewsTenant(matched);
    }
    return {
      badgeLabel: `Tenant #${tenantRef}`,
      id: tenantRef,
      isGlobal: false,
      name: `Tenant #${tenantRef}`,
      slug: null,
    };
  }

  return {
    badgeLabel: 'Global',
    id: null,
    isGlobal: true,
    name: 'Global',
    slug: 'global',
  };
}

/**
 * Formats an ISO date string into a locale-aware UTC publication date label.
 */
export function formatNewsDate(value: string | null | undefined, locale: string): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
