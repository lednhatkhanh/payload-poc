import type { Form, Navigation, News, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

function makeNews(overrides: Partial<News>): News {
  return {
    id: 1,
    tenant: 1,
    title: 'Sample News',
    slug: 'sample-news',
    category: 'advisory',
    reviewStatus: 'approved',
    published: true,
    publishedAt: '2026-12-18T09:00:00.000Z',
    summary: 'Sample summary text.',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

describe('Local Information 7-region directory & 6-tab Country Portal UI boundaries', () => {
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

  it('renders all 6 ONE local portal tabs, local + global news filtering, sub-toggles, CMS blocks, and forms', () => {
    const country = makeTenant({
      id: 3,
      name: 'United States',
      slug: 'us',
      countryCode: 'US',
      region: 'north-america',
      enabledLocales: ['en'],
    });

    const siteSettings: SiteSetting = {
      id: 10,
      tenant: 3,
      siteTitle: 'ONE United States Local Portal',
      tagline: 'Long Beach, Savannah, New York & Intermodal Rail',
      supportEmail: 'us.cs@one-poc.example',
      supportPhone: '+1 800 555 0199',
      officeHours: 'Mon–Fri 08:00–17:00 EST',
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const navigation: Navigation = {
      id: 20,
      tenant: 3,
      items: [{ id: 'n1', label: 'US Advisories', href: '/en/newsroom' }],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const pages: Page[] = [
      {
        id: 30,
        tenant: 3,
        title: 'ONE United States Shipping Portal',
        slug: 'home',
        summary: 'Schedules, cut-offs, local charges, and contacts across US gateways.',
        reviewStatus: 'approved',
        published: true,
        layout: [
          {
            id: 'off1',
            blockType: 'localOffices',
            heading: 'US Regional Offices',
            offices: [
              {
                id: 'o1',
                officeName: 'North America Customer Center',
                city: 'Richmond, VA',
                address: '8730 Stony Point Parkway, Richmond, VA',
                phone: '+1 800 555 0199',
                email: 'us.cs@one-poc.example',
              },
            ],
          },
          {
            id: 'sch1',
            blockType: 'schedulesCutoffs',
            heading: 'US Export Cut-offs',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                id: 's1',
                serviceLane: 'EC1',
                vesselName: 'ONE Competence',
                terminal: 'Port of Savannah',
                cyCutoff: '2026-12-23 16:00',
              },
            ],
          },
          {
            id: 'tar1',
            blockType: 'localChargesTariffs',
            heading: 'United States Local Charges',
            currency: 'USD',
            charges: [
              {
                id: 'c1',
                chargeCode: 'THC',
                description: 'Terminal Handling Charge',
                amount: '510',
              },
            ],
          },
        ],
        createdAt: '2026-12-18T00:00:00.000Z',
        updatedAt: '2026-12-18T00:00:00.000Z',
      },
    ];

    const localNews = [
      makeNews({
        id: 101,
        tenant: 3,
        title: 'Long Beach Rail Ramp Update',
        slug: 'us-long-beach-rail',
        category: 'service-update',
        publishedAt: '2026-12-18T10:00:00.000Z',
      }),
    ];

    const globalNews = [
      makeNews({
        id: 201,
        tenant: 1,
        title: 'Global Methanol Fleet Expansion',
        slug: 'global-methanol-fleet',
        category: 'sustainability',
        publishedAt: '2026-12-17T10:00:00.000Z',
      }),
    ];

    const forms: Form[] = [
      {
        id: 50,
        tenant: 3,
        title: 'United States B/L Amendment Request',
        slug: 'us-bl-amendment',
        published: true,
        submitButtonLabel: 'Submit Amendment Request',
        confirmationType: 'message',
        fields: [
          {
            id: 'usf1',
            blockType: 'text',
            name: 'blNumber',
            label: 'B/L Number',
            required: true,
          },
        ],
        createdAt: '2026-12-18T00:00:00.000Z',
        updatedAt: '2026-12-18T00:00:00.000Z',
      },
    ];

    render(
      <LocaleProvider locale="en">
        <CountryPortalView
          country={country}
          forms={forms}
          globalNews={globalNews}
          locale="en"
          navigation={navigation}
          news={localNews}
          pages={pages}
          siteSettings={siteSettings}
        />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'ONE United States Local Portal' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('us.cs@one-poc.example').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: 'All Regions & Countries' })).toHaveAttribute(
      'href',
      '/en/local-information',
    );

    // Verify all 6 tabs in exact ONE order
    const tabList = screen.getByRole('tablist', { name: 'United States local portal sections' });
    const tabs = within(tabList).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Overview',
      'Import',
      'Export',
      'Local Charges',
      'Local Solutions',
      'Resources',
    ]);

    // Overview displays BOTH local and global news with proper links and filter pills
    const newsSection = screen.getByRole('region', {
      name: 'United States local news and global news',
    });
    expect(
      within(newsSection).getByRole('link', { name: 'Long Beach Rail Ramp Update' }),
    ).toHaveAttribute('href', '/en/local-information/us/news/us-long-beach-rail');
    expect(
      within(newsSection).getByRole('link', { name: 'Global Methanol Fleet Expansion' }),
    ).toHaveAttribute('href', '/en/newsroom/global/global-methanol-fleet');

    // Filter to Global only
    fireEvent.click(within(newsSection).getByRole('button', { name: 'Global (1)' }));
    expect(
      within(newsSection).queryByRole('link', { name: 'Long Beach Rail Ramp Update' }),
    ).not.toBeInTheDocument();
    expect(
      within(newsSection).getByRole('link', { name: 'Global Methanol Fleet Expansion' }),
    ).toBeInTheDocument();

    // Filter to Local only
    fireEvent.click(within(newsSection).getByRole('button', { name: 'United States Local (1)' }));
    expect(
      within(newsSection).getByRole('link', { name: 'Long Beach Rail Ramp Update' }),
    ).toBeInTheDocument();
    expect(
      within(newsSection).queryByRole('link', { name: 'Global Methanol Fleet Expansion' }),
    ).not.toBeInTheDocument();

    // Overview Local Contacts segmented toggle
    expect(screen.getByText('North America Customer Center')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Department Contacts' }));
    expect(screen.getByRole('button', { name: /Customer Service Contacts/i })).toBeInTheDocument();

    // Switch to Import tab
    fireEvent.click(within(tabList).getByRole('tab', { name: 'Import' }));
    expect(
      screen.getByRole('heading', { level: 2, name: /Import — Procedures/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'United States import contacts' }),
    ).toBeInTheDocument();

    // Switch to Export tab + sub-toggle
    fireEvent.click(within(tabList).getByRole('tab', { name: 'Export' }));
    expect(screen.getByRole('table', { name: 'US Export Cut-offs' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Procedures & Local Rules' }));
    expect(
      screen.getByRole('button', { name: /Contacts and Resources — Export/i }),
    ).toBeInTheDocument();

    // Switch to Local Charges tab + sub-toggle
    fireEvent.click(within(tabList).getByRole('tab', { name: 'Local Charges' }));
    expect(screen.getByRole('table', { name: 'United States Local Charges' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Demurrage & Detention' }));
    expect(screen.getByRole('button', { name: /Demurrage Terminal Guide/i })).toBeInTheDocument();

    // Switch to Local Solutions tab + sub-toggle
    fireEvent.click(within(tabList).getByRole('tab', { name: 'Local Solutions' }));
    expect(
      screen.getByRole('button', { name: /United States Domestic & Intermodal Program/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Local Digital Services' }));
    expect(screen.getByText('Electronic Bill of Lading (eB/L)')).toBeInTheDocument();

    // Switch to Resources tab + verify DynamicForm & sub-toggles
    fireEvent.click(within(tabList).getByRole('tab', { name: 'Resources' }));
    expect(
      screen.getByRole('heading', { level: 3, name: 'United States B/L Amendment Request' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /B\/L Number/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Guides & Manuals' }));
    expect(screen.getByText('Last Free Day (LFD) User Guide')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Useful Files & Links' }));
    expect(screen.getByText('Documentation Agreement')).toBeInTheDocument();
  });
});
