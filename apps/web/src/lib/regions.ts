import type { Tenant } from '@repo/payload-types';

export type ShippingRegionKey =
  | 'africa'
  | 'asia'
  | 'europe'
  | 'latin-america'
  | 'middle-east'
  | 'north-america'
  | 'oceania';

export type ShippingRegionMeta = {
  key: ShippingRegionKey;
  label: string;
  summary: string;
};

export const SHIPPING_REGIONS: readonly ShippingRegionMeta[] = [
  {
    key: 'africa',
    label: 'Africa',
    summary: 'East, West, North & Southern African maritime gateways',
  },
  {
    key: 'asia',
    label: 'Asia',
    summary: 'Intra-Asia, East Asia & Southeast Asia hub ports',
  },
  {
    key: 'europe',
    label: 'Europe',
    summary: 'North Europe & Mediterranean container terminals',
  },
  {
    key: 'latin-america',
    label: 'Latin America',
    summary: 'East & West Coast South America and Mexico corridors',
  },
  {
    key: 'middle-east',
    label: 'Middle East',
    summary: 'Arabian Gulf & Red Sea transshipment networks',
  },
  {
    key: 'north-america',
    label: 'North America',
    summary: 'Trans-Pacific & Trans-Atlantic North American gateways',
  },
  {
    key: 'oceania',
    label: 'Oceania',
    summary: 'Australia & New Zealand liner services',
  },
];

export type RegionGroup = ShippingRegionMeta & {
  countries: Tenant[];
};

/**
 * Groups country tenants into the 7 canonical shipping regions, excluding Global tenants.
 */
export function groupCountriesByRegion(tenants: readonly Tenant[]): RegionGroup[] {
  const buckets = new Map<ShippingRegionKey, Tenant[]>();
  for (const region of SHIPPING_REGIONS) {
    buckets.set(region.key, []);
  }

  for (const tenant of tenants) {
    if (tenant.isGlobal || !tenant.region) {
      continue;
    }
    const list = buckets.get(tenant.region);
    if (list) {
      list.push(tenant);
    }
  }

  return SHIPPING_REGIONS.map((region) => ({
    ...region,
    countries: (buckets.get(region.key) ?? []).toSorted((a, b) => a.name.localeCompare(b.name)),
  }));
}
