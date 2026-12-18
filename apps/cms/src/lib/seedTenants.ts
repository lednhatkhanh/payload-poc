import type { Payload } from 'payload';
import { CANONICAL_TENANTS } from '../constants/tenants.ts';

export type SeedTenantsSummary = {
  created: number;
  existing: number;
  total: number;
  tenantIdsBySlug: Record<string, number>;
};

/**
 * Idempotently seeds the 1 Global + 26 Country tenants into Payload's `tenants` collection.
 */
export async function seedCanonicalTenants(payload: Payload): Promise<SeedTenantsSummary> {
  let created = 0;
  let existing = 0;
  const tenantIdsBySlug: Record<string, number> = {};

  const existingDocs = await payload.find({
    collection: 'tenants',
    limit: 200,
    overrideAccess: true,
    where: {
      slug: {
        in: CANONICAL_TENANTS.map((tenant) => tenant.slug),
      },
    },
  });

  for (const doc of existingDocs.docs) {
    tenantIdsBySlug[doc.slug] = doc.id;
  }

  for (const tenant of CANONICAL_TENANTS) {
    const existingId = tenantIdsBySlug[tenant.slug];
    if (existingId !== undefined) {
      existing += 1;
      continue;
    }

    const doc = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: tenant.name,
        slug: tenant.slug,
        countryCode: tenant.countryCode,
        region: tenant.region,
        isGlobal: tenant.isGlobal,
        defaultLocale: tenant.defaultLocale,
        enabledLocales: tenant.enabledLocales,
      },
    });
    tenantIdsBySlug[tenant.slug] = doc.id;
    created += 1;
  }

  return {
    created,
    existing,
    total: CANONICAL_TENANTS.length,
    tenantIdsBySlug,
  };
}
