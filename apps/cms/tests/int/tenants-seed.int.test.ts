import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedCanonicalTenants } from '../../src/lib/seedTenants.ts';
import config from '../../src/payload.config.ts';

const EXPECTED_REGIONS = [
  'africa',
  'asia',
  'europe',
  'latin-america',
  'middle-east',
  'north-america',
  'oceania',
] as const;

describe('CMS 27-tenant (1 Global + 26 Countries) canonical seed boundary', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  afterAll(async () => {
    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('seeds 1 Global tenant and 26 Country tenants across all 7 shipping regions idempotently', async () => {
    const firstRun = await seedCanonicalTenants(payload);
    expect(firstRun.total).toBe(27);

    const allTenants = await payload.find({
      collection: 'tenants',
      limit: 100,
      overrideAccess: true,
    });

    const globals = allTenants.docs.filter((tenant) => tenant.isGlobal);
    const countries = allTenants.docs.filter((tenant) => !tenant.isGlobal);

    expect(globals.length).toBeGreaterThanOrEqual(1);
    expect(globals.some((tenant) => tenant.slug === 'global')).toBe(true);
    expect(countries.length).toBeGreaterThanOrEqual(26);

    const coveredRegions = new Set(countries.map((country) => country.region).filter(Boolean));
    for (const region of EXPECTED_REGIONS) {
      expect(coveredRegions.has(region)).toBe(true);
    }

    // Second run must be completely idempotent
    const secondRun = await seedCanonicalTenants(payload);
    expect(secondRun.created).toBe(0);
    expect(secondRun.total).toBe(27);
  });
});
