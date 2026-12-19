import type { News } from '@repo/payload-types';
import { describe, expect, it } from 'vitest';
import { createCmsClient, getPublishedNews, getPublishedNewsBySlug } from '../../src/lib/cms.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function makeNews(overrides: Partial<News> = {}): News {
  return {
    id: 101,
    tenant: {
      id: 1,
      name: 'Global Corporate',
      slug: 'global',
      isGlobal: true,
      defaultLocale: 'en',
      enabledLocales: ['en', 'vi', 'ja'],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    },
    title: 'Global Fleet Decarbonization Update',
    slug: 'fleet-decarbonization',
    category: 'sustainability',
    reviewStatus: 'approved',
    published: true,
    publishedAt: '2026-12-18T08:00:00.000Z',
    summary: 'Progress toward zero-emission container shipping.',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

describe('web CMS news SDK helpers', () => {
  it('lists cross-tenant published news with depth=2, sort=-publishedAt, locale, category, and limit', async () => {
    const sample = makeNews();
    const requests: string[] = [];

    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push(url);
        return jsonResponse({
          docs: [sample],
          totalDocs: 1,
          limit: 12,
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

    const docs = await getPublishedNews(
      { locale: 'ja', category: 'sustainability', limit: 12 },
      client,
    );

    expect(docs).toEqual([sample]);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain('/api/news');
    expect(requests[0]).toContain('depth=2');
    expect(requests[0]).toContain('sort=-publishedAt');
    expect(requests[0]).toContain('locale=ja');
    expect(requests[0]).toContain('fallback-locale=en');
    expect(requests[0]).toContain('limit=12');
    expect(decodeURIComponent(requests[0] ?? '')).toContain('sustainability');
    expect(decodeURIComponent(requests[0] ?? '')).toContain('published');
  });

  it('scopes getPublishedNews by tenantId when querying a country portal', async () => {
    const vnArticle = makeNews({
      id: 202,
      slug: 'cat-lai-notice',
      category: 'local-notice',
      tenant: 4,
    });
    const requests: string[] = [];

    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push(url);
        return jsonResponse({
          docs: [vnArticle],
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
      },
    });

    const docs = await getPublishedNews({ locale: 'vi', tenantId: 4 }, client);
    expect(docs).toHaveLength(1);
    expect(docs[0]?.slug).toBe('cat-lai-notice');
    expect(decodeURIComponent(requests[0] ?? '')).toContain('[tenant][equals]=4');
  });

  it('fetches a single published news article by slug and tenant with depth=2, returning null when absent', async () => {
    const jpArticle = makeNews({
      id: 303,
      slug: 'yokohama-update',
      category: 'advisory',
      tenant: 5,
    });
    const requests: string[] = [];

    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      fetch: async (input) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push(url);
        const docs = url.includes('missing') ? [] : [jpArticle];
        return jsonResponse({
          docs,
          totalDocs: docs.length,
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

    const found = await getPublishedNewsBySlug(
      'yokohama-update',
      { locale: 'ja', tenantId: 5 },
      client,
    );
    expect(found).toEqual(jpArticle);
    expect(requests[0]).toContain('depth=2');
    expect(decodeURIComponent(requests[0] ?? '')).toContain('[slug][equals]=yokohama-update');
    expect(decodeURIComponent(requests[0] ?? '')).toContain('[tenant][equals]=5');

    const missing = await getPublishedNewsBySlug('missing', { locale: 'en' }, client);
    expect(missing).toBeNull();
  });
});
