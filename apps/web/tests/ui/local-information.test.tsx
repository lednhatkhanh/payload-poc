import type { Form, Navigation, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CountryPortalView } from '../../src/components/CountryPortalView.tsx';
import { LocalInformationDirectory } from '../../src/components/LocalInformationDirectory.tsx';
import { groupCountriesByRegion } from '../../src/lib/regions.ts';

afterEach(() => {
  cleanup();
});

function makeTenant(overrides: Partial<Tenant>): Tenant {
  return {
    id: 1,
    name: 'Tenant',
    slug: 'tenant',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

describe('Local Information 7-region directory & Country Portal UI boundaries', () => {
  it('renders all 7 shipping regions and links each country card to /[locale]/local-information/[country]', () => {
    const tenants: Tenant[] = [
      makeTenant({ id: 1, name: 'Global Corporate', slug: 'global', isGlobal: true }),
      makeTenant({ id: 2, name: 'South Africa', slug: 'za', countryCode: 'ZA', region: 'africa' }),
      makeTenant({
        id: 3,
        name: 'Japan',
        slug: 'jp',
        countryCode: 'JP',
        region: 'asia',
        enabledLocales: ['en', 'ja'],
      }),
      makeTenant({
        id: 4,
        name: 'Vietnam',
        slug: 'vn',
        countryCode: 'VN',
        region: 'asia',
        enabledLocales: ['en', 'vi'],
      }),
      makeTenant({ id: 5, name: 'Germany', slug: 'de', countryCode: 'DE', region: 'europe' }),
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
      makeTenant({ id: 9, name: 'Australia', slug: 'au', countryCode: 'AU', region: 'oceania' }),
    ];

    const regionGroups = groupCountriesByRegion(tenants);

    render(
      <LocaleProvider locale="ja">
        <LocalInformationDirectory locale="ja" regionGroups={regionGroups} />
      </LocaleProvider>,
    );

    for (const regionName of [
      'Africa',
      'Asia',
      'Europe',
      'Latin America',
      'Middle East',
      'North America',
      'Oceania',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: regionName })).toBeInTheDocument();
    }

    const japanLink = screen.getByRole('link', { name: /Japan/i });
    expect(japanLink).toHaveAttribute('href', '/ja/local-information/jp');

    const vietnamLink = screen.getByRole('link', { name: /Vietnam/i });
    expect(vietnamLink).toHaveAttribute('href', '/ja/local-information/vn');
  });

  it('renders a country portal shell with localized settings, navigation, and local portal modules', () => {
    const country = makeTenant({
      id: 3,
      name: 'Japan',
      slug: 'jp',
      countryCode: 'JP',
      region: 'asia',
      enabledLocales: ['en', 'ja'],
    });

    const siteSettings: SiteSetting = {
      id: 10,
      tenant: 3,
      siteTitle: 'ONE ジャパン ローカルポータル',
      tagline: '東京・横浜・大阪・神戸 拠点案内',
      supportEmail: 'jp.cs@one-poc.example',
      supportPhone: '+81 3 5000 0000',
      officeHours: 'Mon–Fri 09:00–17:30 JST',
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const navigation: Navigation = {
      id: 20,
      tenant: 3,
      items: [{ id: 'n1', label: '本船スケジュール', href: '/ja/local-information/jp#schedules' }],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const pages: Page[] = [
      {
        id: 30,
        tenant: 3,
        title: 'ONE ジャパン 輸送ポータル',
        slug: 'home',
        summary: '日本各港の本船スケジュール、カットオフ、ローカルチャージのご案内。',
        reviewStatus: 'approved',
        published: true,
        createdAt: '2026-12-18T00:00:00.000Z',
        updatedAt: '2026-12-18T00:00:00.000Z',
      },
    ];

    const forms: Form[] = [
      {
        id: 50,
        tenant: 3,
        title: '日本ローカルB/L訂正フォーム',
        slug: 'jp-bl-amendment',
        published: true,
        submitButtonLabel: '送信する',
        confirmationType: 'message',
        fields: [
          {
            id: 'jf1',
            blockType: 'text',
            name: 'blNumber',
            label: 'B/L番号',
            required: true,
          },
        ],
        createdAt: '2026-12-18T00:00:00.000Z',
        updatedAt: '2026-12-18T00:00:00.000Z',
      },
    ];

    render(
      <LocaleProvider locale="ja">
        <CountryPortalView
          locale="ja"
          country={country}
          siteSettings={siteSettings}
          navigation={navigation}
          pages={pages}
          forms={forms}
        />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'ONE ジャパン ローカルポータル' }),
    ).toBeInTheDocument();
    expect(screen.getByText('jp.cs@one-poc.example')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All Regions & Countries' })).toHaveAttribute(
      'href',
      '/ja/local-information',
    );
    expect(screen.getByRole('link', { name: '本船スケジュール' })).toHaveAttribute(
      'href',
      '/ja/local-information/jp#schedules',
    );
    expect(screen.getByText('Local Offices & Contacts')).toBeInTheDocument();
    expect(screen.getByText('Schedules & Cut-offs')).toBeInTheDocument();
    expect(screen.getByText('Local Charges & Tariffs')).toBeInTheDocument();
    expect(screen.getByText('ONE ジャパン 輸送ポータル')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: '日本ローカルB/L訂正フォーム' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /B\/L番号/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '送信する' })).toBeInTheDocument();
  });
});
