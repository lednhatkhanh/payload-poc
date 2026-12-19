import type { Tenant } from '@repo/payload-types';
import { describe, expect, it } from 'vitest';
import {
  buildLocalizedPath,
  DEFAULT_LOCALE,
  isSupportedLocale,
  localizeInternalHref,
  SUPPORTED_LOCALES,
} from '../../src/lib/locales.ts';
import { groupCountriesByRegion, SHIPPING_REGIONS } from '../../src/lib/regions.ts';

function makeTenant(overrides: Partial<Tenant>): Tenant {
  return {
    id: 1,
    name: 'Test Tenant',
    slug: 'test',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

describe('locale & path utilities boundary', () => {
  it('validates supported locales en, vi, ja with en as default', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(SUPPORTED_LOCALES).toEqual(['en', 'vi', 'ja']);
    expect(isSupportedLocale('en')).toBe(true);
    expect(isSupportedLocale('vi')).toBe(true);
    expect(isSupportedLocale('ja')).toBe(true);
    expect(isSupportedLocale('fr')).toBe(false);
  });

  it('switches locale segment while preserving country tenant path', () => {
    expect(buildLocalizedPath('/en/local-information/jp', 'ja')).toBe('/ja/local-information/jp');
    expect(buildLocalizedPath('/ja/local-information/vn', 'vi')).toBe('/vi/local-information/vn');
    expect(buildLocalizedPath('/vi', 'en')).toBe('/en');
    expect(buildLocalizedPath('/', 'ja')).toBe('/ja');
    expect(buildLocalizedPath('/local-information', 'vi')).toBe('/vi/local-information');
  });

  it('localizes internal hrefs while preserving query strings, hashes, and safe external URLs', () => {
    expect(localizeInternalHref('/en/services', 'ja')).toBe('/ja/services');
    expect(localizeInternalHref('/en/services', 'vi')).toBe('/vi/services');
    expect(localizeInternalHref('/en/local-information/vn?tab=export#schedules', 'ja')).toBe(
      '/ja/local-information/vn?tab=export#schedules',
    );
    expect(localizeInternalHref('/en', 'ja')).toBe('/ja');
    expect(localizeInternalHref('/services', 'vi')).toBe('/vi/services');

    expect(localizeInternalHref('https://www.one-line.com/en', 'ja')).toBe(
      'https://www.one-line.com/en',
    );
    expect(localizeInternalHref('mailto:support@one-poc.example', 'vi')).toBe(
      'mailto:support@one-poc.example',
    );
    expect(localizeInternalHref('tel:+6560000000', 'ja')).toBe('tel:+6560000000');
    expect(localizeInternalHref('#track', 'ja')).toBe('#track');

    expect(localizeInternalHref('javascript:alert(1)', 'en')).toBeNull();
    expect(localizeInternalHref('//evil.example/phish', 'en')).toBeNull();
    expect(localizeInternalHref('   ', 'en')).toBeNull();
    expect(localizeInternalHref(null, 'en')).toBeNull();
  });
});

describe('shipping region directory grouping boundary', () => {
  it('groups country tenants across all 7 shipping regions and excludes global tenants', () => {
    const tenants: Tenant[] = [
      makeTenant({ id: 1, name: 'Global Corporate', slug: 'global', isGlobal: true }),
      makeTenant({ id: 2, name: 'Vietnam', slug: 'vn', countryCode: 'VN', region: 'asia' }),
      makeTenant({ id: 3, name: 'Japan', slug: 'jp', countryCode: 'JP', region: 'asia' }),
      makeTenant({
        id: 4,
        name: 'South Africa',
        slug: 'za',
        countryCode: 'ZA',
        region: 'africa',
      }),
      makeTenant({
        id: 5,
        name: 'Germany',
        slug: 'de',
        countryCode: 'DE',
        region: 'europe',
      }),
      makeTenant({
        id: 6,
        name: 'Brazil',
        slug: 'br',
        countryCode: 'BR',
        region: 'latin-america',
      }),
      makeTenant({
        id: 7,
        name: 'United Arab Emirates',
        slug: 'ae',
        countryCode: 'AE',
        region: 'middle-east',
      }),
      makeTenant({
        id: 8,
        name: 'United States',
        slug: 'us',
        countryCode: 'US',
        region: 'north-america',
      }),
      makeTenant({
        id: 9,
        name: 'Australia',
        slug: 'au',
        countryCode: 'AU',
        region: 'oceania',
      }),
    ];

    const grouped = groupCountriesByRegion(tenants);
    expect(grouped).toHaveLength(7);
    expect(grouped.map((group) => group.key)).toEqual(SHIPPING_REGIONS.map((region) => region.key));

    const asia = grouped.find((group) => group.key === 'asia');
    expect(asia?.label).toBe('Asia');
    expect(asia?.countries.map((country) => country.slug)).toEqual(['jp', 'vn']);

    const allGroupedSlugs = grouped.flatMap((group) => group.countries.map((c) => c.slug));
    expect(allGroupedSlugs).not.toContain('global');
  });
});
