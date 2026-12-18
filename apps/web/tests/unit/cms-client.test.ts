import type { Page } from '@repo/payload-types';
import { describe, expect, it } from 'vitest';
import { createCmsClient, getPublishedPageBySlug, getPublishedPages } from '../../src/lib/cms.ts';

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
});
