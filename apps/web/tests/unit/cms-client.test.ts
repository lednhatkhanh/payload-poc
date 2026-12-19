import type {
  Form,
  FormSubmission,
  Navigation,
  Page,
  SiteSetting,
  Tenant,
} from '@repo/payload-types';
import { describe, expect, it } from 'vitest';
import {
  createCmsClient,
  getPublishedFormBySlug,
  getPublishedForms,
  getPublishedPageBySlug,
  getPublishedPages,
  getTenantBySlug,
  getTenantNavigation,
  getTenants,
  getTenantSiteSettings,
  submitForm,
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
      reviewStatus: 'approved',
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
    expect(requests[0]).toContain('depth=2');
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
    const requests: string[] = [];
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push(url);
        return jsonResponse({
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
        });
      },
    });

    const pages = await getPublishedPages(client);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.slug).toBe('schedules');
    expect(requests[0]).toContain('depth=2');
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

  it('fetches localized published forms for a tenant and submits form responses without sending client tenant', async () => {
    const sampleForm: Form = {
      id: 7,
      tenant: 5,
      title: 'B/L修正依頼',
      slug: 'bl-amendment',
      published: true,
      submitButtonLabel: '送信',
      confirmationType: 'message',
      fields: [
        {
          id: 'f1',
          blockType: 'text',
          name: 'blNumber',
          label: 'B/L番号',
          required: true,
        },
      ],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const sampleSubmission: FormSubmission = {
      id: 99,
      tenant: 5,
      form: 7,
      submissionData: [{ field: 'blNumber', value: 'ONEYTYO123456' }],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const requests: Array<{ body?: string; method: string; url: string }> = [];
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input, init) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const method = init?.method ?? 'GET';
        const body = typeof init?.body === 'string' ? init.body : undefined;
        requests.push({ url, method, body });

        if (url.includes('/api/forms')) {
          return jsonResponse({
            docs: [sampleForm],
            totalDocs: 1,
            limit: 20,
            totalPages: 1,
            page: 1,
            pagingCounter: 1,
            hasPrevPage: false,
            hasNextPage: false,
            prevPage: null,
            nextPage: null,
          });
        }

        return jsonResponse({ doc: sampleSubmission }, 201);
      },
    });

    const forms = await getPublishedForms({ locale: 'ja', tenantId: 5 }, client);
    expect(forms).toHaveLength(1);
    expect(forms[0]?.title).toBe('B/L修正依頼');

    const bySlug = await getPublishedFormBySlug(
      'bl-amendment',
      { locale: 'ja', tenantId: 5 },
      client,
    );
    expect(bySlug?.id).toBe(7);

    const created = await submitForm(7, [{ field: 'blNumber', value: 'ONEYTYO123456' }], client);
    expect(created.id).toBe(99);
    expect(created.tenant).toBe(5);

    const postCall = requests.find((req) => req.url.includes('/api/form-submissions'));
    expect(postCall?.method).toBe('POST');
    const parsedBody = JSON.parse(postCall?.body ?? '{}') as Record<string, unknown>;
    expect(parsedBody).toEqual({
      form: 7,
      submissionData: [{ field: 'blNumber', value: 'ONEYTYO123456' }],
    });
    expect(parsedBody).not.toHaveProperty('tenant');
  });
});
