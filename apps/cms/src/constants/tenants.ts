export type ShippingRegion =
  | 'africa'
  | 'asia'
  | 'europe'
  | 'latin-america'
  | 'middle-east'
  | 'north-america'
  | 'oceania';

export type SupportedLocale = 'en' | 'vi' | 'ja';

export type CanonicalTenantDefinition = {
  name: string;
  slug: string;
  countryCode?: string;
  region?: ShippingRegion;
  isGlobal: boolean;
  defaultLocale: SupportedLocale;
  enabledLocales: SupportedLocale[];
};

/**
 * Canonical 27-tenant catalog (1 Global + 26 Country portals across 7 shipping regions)
 * consolidating the 27 legacy Drupal sites into a single Payload CMS instance.
 */
export const CANONICAL_TENANTS: readonly CanonicalTenantDefinition[] = [
  {
    name: 'Global Corporate',
    slug: 'global',
    isGlobal: true,
    defaultLocale: 'en',
    enabledLocales: ['en', 'vi', 'ja'],
  },
  // Africa (3)
  {
    name: 'South Africa',
    slug: 'za',
    countryCode: 'ZA',
    region: 'africa',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Egypt',
    slug: 'eg',
    countryCode: 'EG',
    region: 'africa',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Kenya',
    slug: 'ke',
    countryCode: 'KE',
    region: 'africa',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  // Asia (8)
  {
    name: 'Vietnam',
    slug: 'vn',
    countryCode: 'VN',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en', 'vi'],
  },
  {
    name: 'Japan',
    slug: 'jp',
    countryCode: 'JP',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en', 'ja'],
  },
  {
    name: 'Singapore',
    slug: 'sg',
    countryCode: 'SG',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'China',
    slug: 'cn',
    countryCode: 'CN',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'South Korea',
    slug: 'kr',
    countryCode: 'KR',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Thailand',
    slug: 'th',
    countryCode: 'TH',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Malaysia',
    slug: 'my',
    countryCode: 'MY',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Indonesia',
    slug: 'id',
    countryCode: 'ID',
    region: 'asia',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  // Europe (5)
  {
    name: 'United Kingdom',
    slug: 'gb',
    countryCode: 'GB',
    region: 'europe',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Germany',
    slug: 'de',
    countryCode: 'DE',
    region: 'europe',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Netherlands',
    slug: 'nl',
    countryCode: 'NL',
    region: 'europe',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'France',
    slug: 'fr',
    countryCode: 'FR',
    region: 'europe',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Spain',
    slug: 'es',
    countryCode: 'ES',
    region: 'europe',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  // Latin America (3)
  {
    name: 'Brazil',
    slug: 'br',
    countryCode: 'BR',
    region: 'latin-america',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Mexico',
    slug: 'mx',
    countryCode: 'MX',
    region: 'latin-america',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Chile',
    slug: 'cl',
    countryCode: 'CL',
    region: 'latin-america',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  // Middle East (3)
  {
    name: 'United Arab Emirates',
    slug: 'ae',
    countryCode: 'AE',
    region: 'middle-east',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Saudi Arabia',
    slug: 'sa',
    countryCode: 'SA',
    region: 'middle-east',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Qatar',
    slug: 'qa',
    countryCode: 'QA',
    region: 'middle-east',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  // North America (2)
  {
    name: 'United States',
    slug: 'us',
    countryCode: 'US',
    region: 'north-america',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'Canada',
    slug: 'ca',
    countryCode: 'CA',
    region: 'north-america',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  // Oceania (2)
  {
    name: 'Australia',
    slug: 'au',
    countryCode: 'AU',
    region: 'oceania',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
  {
    name: 'New Zealand',
    slug: 'nz',
    countryCode: 'NZ',
    region: 'oceania',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
  },
] as const;
