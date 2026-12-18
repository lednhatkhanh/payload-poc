import type { Navigation, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { describe, expect, it } from 'vitest';
import {
  createCmsClient,
  getPublishedPageBySlug,
  getPublishedPages,
  getTenantBySlug,
  getTenantNavigation,
  getTenants,
  getTenantSiteSettings,
} from '../../src/lib/cms.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

describe('web CMS @payloadcms/sdk client boundary', () => {
  it('fetches a published page by slug from the Payload REST API', async () => {
    const samplePage: Page = {
      id: 1,
      tenant: 1,
      title: 'Global Ocean Freight Network',
      slug: 'home',
      summary: 'Connecting global trade lanes across 27 portals.',
      published: true,
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const requests: string[] = [];
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push(url);
        return jsonResponse({
          docs: [samplePage],
          totalDocs: 1,
          limit: 1,
          totalPages: 1,
          page: 1,
          pagingCounter: 1,
          hasPrevPage: false,
          hasNextPage: false,
          prevPage: null,
          nextPage: null,
        });
      },
    });

    const page = await getPublishedPageBySlug('home', client);

    expect(page).toEqual(samplePage);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain('http://127.0.0.1:3001/api/pages');
    expect(requests[0]).toContain('home');
  });

  it('returns null when no published page matches the slug', async () => {
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async () =>
        jsonResponse({
          docs: [],
          totalDocs: 0,
          limit: 1,
          totalPages: 1,
          page: 1,
          pagingCounter: 1,
          hasPrevPage: false,
          hasNextPage: false,
          prevPage: null,
          nextPage: null,
        }),
    });

    const page = await getPublishedPageBySlug('missing-page', client);
    expect(page).toBeNull();
  });

  it('lists published pages sorted by updatedAt descending', async () => {
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async () =>
        jsonResponse({
          docs: [
            {
              id: 2,
              title: 'Schedule & Cut-offs',
              slug: 'schedules',
              summary: 'Weekly vessel departures.',
              published: true,
              createdAt: '2026-12-18T00:00:00.000Z',
              updatedAt: '2026-12-18T01:00:00.000Z',
            },
          ],
          totalDocs: 1,
          limit: 10,
          totalPages: 1,
          page: 1,
          pagingCounter: 1,
          hasPrevPage: false,
          hasNextPage: false,
          prevPage: null,
          nextPage: null,
        }),
    });

    const pages = await getPublishedPages(client);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.slug).toBe('schedules');
  });

  it('fetches tenants, country tenant by slug, and localized tenant-scoped settings & navigation', async () => {
    const sampleTenant: Tenant = {
      id: 5,
      name: 'Japan',
      slug: 'jp',
      countryCode: 'JP',
      region: 'asia',
      isGlobal: false,
      defaultLocale: 'en',
      enabledLocales: ['en', 'ja'],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const sampleSettings: SiteSetting = {
      id: 10,
      tenant: 5,
      siteTitle: 'ONE ジャパン',
      tagline: 'Container Shipping in Japan',
      supportEmail: 'jp.cs@one-poc.example',
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const sampleNavigation: Navigation = {
      id: 12,
      tenant: 5,
      items: [{ id: '1', label: 'スケジュール', href: '/ja/local-information/jp#schedules' }],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const requests: string[] = [];
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push(url);
        if (url.includes('/api/tenants')) {
          return jsonResponse({
            docs: [sampleTenant],
            totalDocs: 1,
            limit: 50,
            totalPages: 1,
            page: 1,
            pagingCounter: 1,
            hasPrevPage: false,
            hasNextPage: false,
            prevPage: null,
            nextPage: null,
          });
        }
        if (url.includes('/api/site-settings')) {
          return jsonResponse({
            docs: [sampleSettings],
            totalDocs: 1,
            limit: 1,
            totalPages: 1,
            page: 1,
            pagingCounter: 1,
            hasPrevPage: false,
            hasNextPage: false,
            prevPage: null,
            nextPage: null,
          });
        }
        return jsonResponse({
          docs: [sampleNavigation],
          totalDocs: 1,
          limit: 1,
          totalPages: 1,
          page: 1,
          pagingCounter: 1,
          hasPrevPage: false,
          hasNextPage: false,
          prevPage: null,
          nextPage: null,
        });
      },
    });

    const tenants = await getTenants(client);
    expect(tenants).toHaveLength(1);

    const jpTenant = await getTenantBySlug('jp', client);
    expect(jpTenant?.slug).toBe('jp');

    const settings = await getTenantSiteSettings(5, 'ja', client);
    expect(settings?.siteTitle).toBe('ONE ジャパン');

    const nav = await getTenantNavigation(5, 'ja', client);
    expect(nav?.items?.[0]?.label).toBe('スケジュール');

    expect(
      requests.some(
        (url) =>
          url.includes('/api/site-settings') &&
          url.includes('locale=ja') &&
          url.includes('depth=1'),
      ),
    ).toBe(true);
    expect(
      requests.some((url) => url.includes('/api/navigation') && url.includes('locale=ja')),
    ).toBe(true);
  });
});
