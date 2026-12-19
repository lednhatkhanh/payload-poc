import type { Media, Page, Tenant } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CmsPageView } from '../../src/components/CmsPageView.tsx';
import { CountryPortalView } from '../../src/components/CountryPortalView.tsx';
import { PageBlocks, PageRichText } from '../../src/components/PageBlocks.tsx';
import { PortalShell } from '../../src/components/PortalShell.tsx';

afterEach(() => {
  cleanup();
});

const SAMPLE_MEDIA: Media = {
  id: 42,
  tenant: 2,
  alt: 'ONE magenta container vessel at port',
  caption: 'Weekly mainline vessel call',
  url: 'https://cdn.one-poc.example/media/vessel-hero.jpg',
  width: 1600,
  height: 900,
  focalX: 60,
  focalY: 40,
  sizes: {
    thumbnail: {
      url: 'https://cdn.one-poc.example/media/vessel-thumb.jpg',
      width: 400,
      height: 300,
    },
    card: {
      url: 'https://cdn.one-poc.example/media/vessel-card.jpg',
      width: 768,
      height: 512,
    },
    hero: {
      url: 'https://cdn.one-poc.example/media/vessel-hero.jpg',
      width: 1600,
      height: 900,
    },
  },
  createdAt: '2026-12-19T00:00:00.000Z',
  updatedAt: '2026-12-19T00:00:00.000Z',
};

describe('Shipping PageBlocks & RichText UI boundaries', () => {
  it('renders all 7 shipping layout blocks with accessible roles, tables, media, and links', () => {
    const blocks: NonNullable<Page['layout']> = [
      {
        id: 'b-hero',
        blockType: 'hero',
        eyebrow: 'Global Network',
        heading: 'Connected Across Every Trade Lane',
        subheading: 'Reliable container shipping from Asia to Europe and the Americas.',
        media: SAMPLE_MEDIA,
        ctaLabel: 'Browse Schedules',
        ctaHref: '/en/local-information/vn#schedules',
      },
      {
        id: 'b-services',
        blockType: 'serviceGrid',
        heading: 'Featured Services',
        description: 'Direct mainline loops calling major hub ports.',
        services: [
          {
            id: 's1',
            code: 'FP2',
            title: 'Far East - Europe',
            description: 'Weekly express transit via Singapore and Cai Mep.',
            href: '/en/services/fp2',
          },
        ],
      },
      {
        id: 'b-offices',
        blockType: 'localOffices',
        heading: 'Local Offices & Contacts',
        offices: [
          {
            id: 'o1',
            officeName: 'Ho Chi Minh City Branch',
            city: 'Ho Chi Minh City',
            address: '115 Nguyen Hue Blvd, District 1',
            phone: '+84 28 3910 0000',
            email: 'vn.cs@one-poc.example',
            hours: 'Mon-Fri 08:30-17:30 ICT',
          },
        ],
      },
      {
        id: 'b-schedules',
        blockType: 'schedulesCutoffs',
        heading: 'Schedules & Cut-offs',
        effectiveDate: '2026-12-19',
        schedules: [
          {
            id: 'sc1',
            serviceLane: 'EC1',
            vesselName: 'ONE Innovator',
            terminal: 'TCIT Cai Mep',
            cyCutoff: '2026-12-23 12:00',
            siCutoff: '2026-12-22 10:00',
            etd: '2026-12-25 04:00',
          },
        ],
      },
      {
        id: 'b-tariffs',
        blockType: 'localChargesTariffs',
        heading: 'Local Charges & Tariffs',
        currency: 'USD',
        effectiveDate: '2027-01-01',
        charges: [
          {
            id: 'c1',
            chargeCode: 'THC',
            description: 'Terminal Handling Charge',
            containerSize: '40HC',
            amount: '185',
            notes: 'Export shipments only.',
          },
        ],
      },
      {
        id: 'b-advisory',
        blockType: 'advisoryBanner',
        severity: 'urgent',
        title: 'Port Gate Advisory',
        message: 'Night gate maintenance scheduled for Sunday.',
        effectiveDate: '2026-12-20',
        linkLabel: 'Read Advisory',
        linkHref: '/en/local-information/vn/advisories',
      },
      {
        id: 'b-rich',
        blockType: 'richContent',
        heading: 'Booking Guidelines',
        body: {
          root: {
            type: 'root',
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
            children: [
              {
                type: 'paragraph',
                version: 1,
                children: [
                  {
                    type: 'text',
                    version: 1,
                    format: 1,
                    text: 'VGM deadline:',
                  },
                  {
                    type: 'text',
                    version: 1,
                    format: 0,
                    text: ' Submit verified gross mass before CY cut-off.',
                  },
                ],
              },
            ],
          },
        },
      },
    ];

    render(
      <LocaleProvider locale="en">
        <PageBlocks blocks={blocks} locale="en" />
      </LocaleProvider>,
    );

    // Hero
    expect(
      screen.getByRole('heading', { level: 2, name: 'Connected Across Every Trade Lane' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'ONE magenta container vessel at port' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Browse Schedules' })).toHaveAttribute(
      'href',
      '/en/local-information/vn#schedules',
    );

    // Service Grid
    expect(
      screen.getByRole('heading', { level: 2, name: 'Featured Services' }),
    ).toBeInTheDocument();
    expect(screen.getByText('FP2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Far East - Europe/i })).toHaveAttribute(
      'href',
      '/en/services/fp2',
    );

    // Local Offices
    expect(
      screen.getByRole('heading', { level: 2, name: 'Local Offices & Contacts' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ho Chi Minh City Branch')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'vn.cs@one-poc.example' })).toHaveAttribute(
      'href',
      'mailto:vn.cs@one-poc.example',
    );
    expect(screen.getByRole('link', { name: '+84 28 3910 0000' })).toHaveAttribute(
      'href',
      'tel:+842839100000',
    );

    // Schedules table
    const schedulesTable = screen.getByRole('table', { name: 'Schedules & Cut-offs' });
    expect(
      within(schedulesTable).getByRole('columnheader', { name: 'Service Lane' }),
    ).toBeVisible();
    expect(within(schedulesTable).getByRole('cell', { name: 'ONE Innovator' })).toBeVisible();
    expect(within(schedulesTable).getByRole('cell', { name: 'TCIT Cai Mep' })).toBeVisible();

    // Charges table
    const chargesTable = screen.getByRole('table', { name: 'Local Charges & Tariffs' });
    expect(within(chargesTable).getByRole('columnheader', { name: 'Charge Code' })).toBeVisible();
    expect(within(chargesTable).getByRole('cell', { name: 'THC' })).toBeVisible();
    expect(within(chargesTable).getByRole('cell', { name: '185 USD' })).toBeVisible();

    // Urgent Advisory Banner uses role="alert"
    const alertBanner = screen.getByRole('alert');
    expect(within(alertBanner).getByText('Port Gate Advisory')).toBeInTheDocument();
    expect(within(alertBanner).getByRole('link', { name: 'Read Advisory' })).toHaveAttribute(
      'href',
      '/en/local-information/vn/advisories',
    );

    // Rich content block
    expect(
      screen.getByRole('heading', { level: 2, name: 'Booking Guidelines' }),
    ).toBeInTheDocument();
    expect(screen.getByText('VGM deadline:').tagName).toBe('STRONG');
    expect(screen.getByText(/Submit verified gross mass/i)).toBeInTheDocument();
  });

  it('renders Lexical rich text nodes including headings, lists, quotes, links, and embedded shipping blocks', () => {
    const content: NonNullable<Page['content']> = {
      root: {
        type: 'root',
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
        children: [
          {
            type: 'heading',
            tag: 'h2',
            version: 1,
            children: [{ type: 'text', version: 1, format: 0, text: 'Customs Preparation' }],
          },
          {
            type: 'paragraph',
            version: 1,
            children: [
              { type: 'text', version: 1, format: 0, text: 'Review ' },
              {
                type: 'link',
                version: 1,
                fields: { url: 'https://example.com/customs', newTab: true },
                children: [{ type: 'text', version: 1, format: 0, text: 'customs rules' }],
              },
              { type: 'text', version: 1, format: 0, text: ' or unsafe ' },
              {
                type: 'link',
                version: 1,
                fields: { url: 'javascript:alert(1)' },
                children: [{ type: 'text', version: 1, format: 0, text: 'blocked link' }],
              },
            ],
          },
          {
            type: 'list',
            listType: 'bullet',
            version: 1,
            children: [
              {
                type: 'listitem',
                version: 1,
                children: [
                  { type: 'text', version: 1, format: 0, text: 'Prepare commercial invoice' },
                ],
              },
              {
                type: 'listitem',
                version: 1,
                children: [
                  { type: 'text', version: 1, format: 0, text: 'Submit SI prior to cut-off' },
                ],
              },
            ],
          },
          {
            type: 'quote',
            version: 1,
            children: [
              { type: 'text', version: 1, format: 2, text: 'Late filings incur amendment fees.' },
            ],
          },
          {
            type: 'block',
            version: 2,
            fields: {
              blockType: 'advisoryBanner',
              severity: 'warning',
              title: 'Holiday Cut-off Shift',
              message: 'CY closes 24 hours earlier during Tet holiday.',
            },
          },
          {
            type: 'block',
            version: 2,
            fields: {
              blockType: 'localChargesTariffs',
              heading: 'Holiday Surcharges',
              currency: 'USD',
              charges: [
                {
                  id: 'hs1',
                  chargeCode: 'PSS',
                  description: 'Peak Season Surcharge',
                  containerSize: '20GP',
                  amount: '100',
                },
              ],
            },
          },
        ],
      },
    };

    render(
      <LocaleProvider locale="en">
        <PageRichText content={content} locale="en" />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Customs Preparation' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'customs rules' })).toHaveAttribute(
      'href',
      'https://example.com/customs',
    );
    expect(screen.queryByRole('link', { name: 'blocked link' })).not.toBeInTheDocument();
    expect(screen.getByText(/blocked link/)).toBeInTheDocument();

    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getByText('Prepare commercial invoice')).toBeInTheDocument();
    expect(screen.getByText('Late filings incur amendment fees.').tagName).toBe('EM');

    const statusBanner = screen.getByRole('status');
    expect(within(statusBanner).getByText('Holiday Cut-off Shift')).toBeInTheDocument();

    const surchargeTable = screen.getByRole('table', { name: 'Holiday Surcharges' });
    expect(within(surchargeTable).getByRole('cell', { name: '100 USD' })).toBeVisible();
  });

  it('renders CmsPageView, PortalShell, and CountryPortalView with layout blocks and tenant breadcrumbs', () => {
    const country: Tenant = {
      id: 4,
      name: 'Vietnam',
      slug: 'vn',
      countryCode: 'VN',
      region: 'asia',
      isGlobal: false,
      defaultLocale: 'en',
      enabledLocales: ['en', 'vi'],
      createdAt: '2026-12-19T00:00:00.000Z',
      updatedAt: '2026-12-19T00:00:00.000Z',
    };

    const pageWithBlocks: Page = {
      id: 99,
      tenant: 4,
      title: 'Vietnam Local Tariffs',
      slug: 'local-tariffs',
      summary: 'Official local charges for Vietnam export shipments.',
      reviewStatus: 'approved',
      published: true,
      layout: [
        {
          id: 't1',
          blockType: 'advisoryBanner',
          severity: 'info',
          title: 'Updated Tariff Schedule',
          message: 'Effective from January 1, 2027.',
        },
      ],
      createdAt: '2026-12-19T00:00:00.000Z',
      updatedAt: '2026-12-19T00:00:00.000Z',
    };

    const { unmount } = render(
      <LocaleProvider locale="vi">
        <CmsPageView country={country} locale="vi" page={pageWithBlocks} />
      </LocaleProvider>,
    );

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Local Information' })).toHaveAttribute(
      'href',
      '/vi/local-information',
    );
    expect(within(breadcrumb).getByRole('link', { name: 'Vietnam' })).toHaveAttribute(
      'href',
      '/vi/local-information/vn',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Vietnam Local Tariffs' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Updated Tariff Schedule')).toBeInTheDocument();
    unmount();

    const homeWithBlock: Page = {
      ...pageWithBlocks,
      id: 100,
      slug: 'home',
      title: 'Home Portal',
    };

    const { unmount: unmountHome } = render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" starterPage={homeWithBlock} pages={[pageWithBlocks]} />
      </LocaleProvider>,
    );
    expect(screen.getByText('Updated Tariff Schedule')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vietnam Local Tariffs' })).toHaveAttribute(
      'href',
      '/en/local-tariffs',
    );
    unmountHome();

    render(
      <LocaleProvider locale="en">
        <CountryPortalView
          country={country}
          homePage={homeWithBlock}
          locale="en"
          pages={[pageWithBlocks]}
        />
      </LocaleProvider>,
    );
    expect(screen.getByText('Updated Tariff Schedule')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vietnam Local Tariffs' })).toHaveAttribute(
      'href',
      '/en/local-information/vn/local-tariffs',
    );
  });
});
