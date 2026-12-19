import crypto from 'node:crypto';
import type { News, Page } from '@repo/payload-types';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

const mockDraftEnable = vi.fn<() => void>();
const mockDraftDisable = vi.fn<() => void>();
const mockRevalidateTag = vi.fn<(tag: string, profile: string | { expire?: number }) => void>();
const mockRevalidatePath = vi.fn<(originalPath: string, type?: 'layout' | 'page') => void>();

vi.mock('next/headers', () => ({
  draftMode: vi.fn<() => Promise<{ disable: () => void; enable: () => void; isEnabled: boolean }>>(
    async () => ({
      disable: mockDraftDisable,
      enable: mockDraftEnable,
      isEnabled: false,
    }),
  ),
}));

vi.mock('next/cache', () => ({
  revalidatePath: (originalPath: string, type?: 'layout' | 'page') =>
    type !== undefined ? mockRevalidatePath(originalPath, type) : mockRevalidatePath(originalPath),
  revalidateTag: (tag: string, profile: string | { expire?: number }) =>
    mockRevalidateTag(tag, profile),
}));

import { GET as disableDraftGET } from '../../src/app/api/draft/disable/route.ts';
import { GET as draftGET } from '../../src/app/api/draft/route.ts';
import { POST as revalidatePOST } from '../../src/app/api/revalidate/route.ts';
import {
  createCmsClient,
  getPublishedNewsBySlug,
  getPublishedPageBySlug,
} from '../../src/lib/cms.ts';
import { sanitizeRedirectPath, verifyRevalidationSignature } from '../../src/lib/preview.ts';

function signBody(body: string, secret: string): string {
  return `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Web /api/draft and /api/draft/disable route handlers', () => {
  const origSecret = process.env.DRAFT_PREVIEW_SECRET;
  const origCmsUrl = process.env.CMS_URL;
  const origWebUrl = process.env.WEB_URL;
  let fetchSpy: MockInstance<typeof globalThis.fetch>;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DRAFT_PREVIEW_SECRET = 'shared-draft-secret-value';
    process.env.CMS_URL = 'http://127.0.0.1:3001';
    delete process.env.WEB_URL;
  });

  afterEach(() => {
    fetchSpy?.mockRestore();
    if (origSecret === undefined) {
      delete process.env.DRAFT_PREVIEW_SECRET;
    } else {
      process.env.DRAFT_PREVIEW_SECRET = origSecret;
    }
    if (origCmsUrl === undefined) {
      delete process.env.CMS_URL;
    } else {
      process.env.CMS_URL = origCmsUrl;
    }
    if (origWebUrl === undefined) {
      delete process.env.WEB_URL;
    } else {
      process.env.WEB_URL = origWebUrl;
    }
  });

  it('sanitizes redirect paths to prevent open redirects', () => {
    expect(sanitizeRedirectPath('/vi/local-information/vn/offices')).toBe(
      '/vi/local-information/vn/offices',
    );
    expect(sanitizeRedirectPath('/en/newsroom/global/update?tab=summary')).toBe(
      '/en/newsroom/global/update?tab=summary',
    );
    expect(sanitizeRedirectPath('https://evil.example/phish')).toBe('/en');
    expect(sanitizeRedirectPath('//evil.example/phish')).toBe('/en');
    expect(sanitizeRedirectPath('/\\evil.example/phish')).toBe('/en');
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/en');
    expect(sanitizeRedirectPath('')).toBe('/en');
    expect(sanitizeRedirectPath(null)).toBe('/en');
  });

  it('rejects missing or invalid preview secret with 401', async () => {
    const missingReq = new NextRequest('http://localhost:3000/api/draft?path=/en');
    const missingRes = await draftGET(missingReq);
    expect(missingRes.status).toBe(401);
    expect(mockDraftEnable).not.toHaveBeenCalled();

    const wrongReq = new NextRequest(
      'http://localhost:3000/api/draft?path=/en&previewSecret=wrong-secret',
    );
    const wrongRes = await draftGET(wrongReq);
    expect(wrongRes.status).toBe(401);
    expect(mockDraftEnable).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated CMS sessions with 401', async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ user: null }, 200));

    const req = new NextRequest(
      'http://localhost:3000/api/draft?path=/en/about&previewSecret=shared-draft-secret-value',
    );
    const res = await draftGET(req);
    expect(res.status).toBe(401);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://127.0.0.1:3001/api/users/me',
      expect.objectContaining({
        cache: 'no-store',
      }),
    );
    expect(mockDraftEnable).not.toHaveBeenCalled();
  });

  it('enables draft mode and redirects safely for valid secret and authenticated CMS user', async () => {
    fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ user: { id: 1, email: 'editor@one-poc.example' } }, 200));

    const req = new NextRequest(
      'http://localhost:3000/api/draft?path=/ja/local-information/jp/tariffs&previewSecret=shared-draft-secret-value',
      {
        headers: { cookie: 'payload-token=jwt-abc' },
      },
    );
    const res = await draftGET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/ja/local-information/jp/tariffs',
    );
    expect(mockDraftEnable).toHaveBeenCalledTimes(1);

    const meHeaders = new Headers(fetchSpy.mock.calls[0]?.[1]?.headers);
    expect(meHeaders.get('cookie')).toBe('payload-token=jwt-abc');
    expect(meHeaders.get('authorization')).toBe('JWT jwt-abc');
  });

  it('redirects using WEB_URL origin behind TLS-terminating reverse proxies', async () => {
    process.env.WEB_URL = 'https://web.136.81.119.34.nip.io';
    fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ user: { id: 1, email: 'editor@one-poc.example' } }, 200));

    const draftReq = new NextRequest(
      'http://0.0.0.0:3000/api/draft?path=/en/local-information/ae/news/ae-jebel-ali-transit-enhancement&previewSecret=shared-draft-secret-value',
      {
        headers: { cookie: 'payload-token=jwt-xyz' },
      },
    );
    const draftRes = await draftGET(draftReq);
    expect(draftRes.status).toBe(307);
    expect(draftRes.headers.get('location')).toBe(
      'https://web.136.81.119.34.nip.io/en/local-information/ae/news/ae-jebel-ali-transit-enhancement',
    );

    const disableReq = new NextRequest(
      'http://0.0.0.0:3000/api/draft/disable?redirect=/en/local-information/ae/news/ae-jebel-ali-transit-enhancement',
    );
    const disableRes = await disableDraftGET(disableReq);
    expect(disableRes.status).toBe(307);
    expect(disableRes.headers.get('location')).toBe(
      'https://web.136.81.119.34.nip.io/en/local-information/ae/news/ae-jebel-ali-transit-enhancement',
    );
  });

  it('blocks open redirect targets even with valid secret and session', async () => {
    fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ user: { id: 1, email: 'editor@one-poc.example' } }, 200));

    const req = new NextRequest(
      'http://localhost:3000/api/draft?redirect=https://attacker.example/steal&previewSecret=shared-draft-secret-value',
    );
    const res = await draftGET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/en');
    expect(mockDraftEnable).toHaveBeenCalledTimes(1);
  });

  it('disables draft mode and redirects safely on /api/draft/disable', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/draft/disable?redirect=//evil.example/bounce',
    );
    const res = await disableDraftGET(req);

    expect(mockDraftDisable).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/en');
  });
});

describe('Web /api/revalidate route handler', () => {
  const origSecret = process.env.REVALIDATION_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REVALIDATION_SECRET = 'shared-revalidation-secret-value';
  });

  afterEach(() => {
    if (origSecret === undefined) {
      delete process.env.REVALIDATION_SECRET;
    } else {
      process.env.REVALIDATION_SECRET = origSecret;
    }
  });

  it('verifies HMAC-SHA256 webhook signatures cleanly', () => {
    const body = '{"collection":"pages"}';
    const sig = signBody(body, 'shared-revalidation-secret-value');
    expect(verifyRevalidationSignature(body, sig, 'shared-revalidation-secret-value')).toBe(true);
    expect(
      verifyRevalidationSignature(body, 'sha256=deadbeef', 'shared-revalidation-secret-value'),
    ).toBe(false);
    expect(verifyRevalidationSignature(body, null, 'shared-revalidation-secret-value')).toBe(false);
  });

  it('rejects missing or invalid X-Revalidation-Signature with 401', async () => {
    const body = JSON.stringify({ collection: 'pages', paths: ['/en'], tags: ['pages'] });

    const missingReq = new NextRequest('http://localhost:3000/api/revalidate', {
      body,
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });
    const missingRes = await revalidatePOST(missingReq);
    expect(missingRes.status).toBe(401);
    expect(mockRevalidateTag).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();

    const invalidReq = new NextRequest('http://localhost:3000/api/revalidate', {
      body,
      headers: {
        'Content-Type': 'application/json',
        'X-Revalidation-Signature': 'sha256=invalid',
      },
      method: 'POST',
    });
    const invalidRes = await revalidatePOST(invalidReq);
    expect(invalidRes.status).toBe(401);
    expect(mockRevalidateTag).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it('invalidates verified cache tags and safe internal paths on valid signature', async () => {
    const body = JSON.stringify({
      collection: 'news',
      operation: 'update',
      paths: ['/en/newsroom', '/vi/local-information/vn/news/notice', 'https://evil.example/skip'],
      slug: 'notice',
      tags: ['news', 'news:vn', 'news:vn:notice'],
      tenantSlug: 'vn',
    });
    const req = new NextRequest('http://localhost:3000/api/revalidate', {
      body,
      headers: {
        'Content-Type': 'application/json',
        'X-Revalidation-Signature': signBody(body, 'shared-revalidation-secret-value'),
      },
      method: 'POST',
    });

    const res = await revalidatePOST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { paths: string[]; revalidated: boolean; tags: string[] };
    expect(json.revalidated).toBe(true);
    expect(json.tags).toEqual(['news', 'news:vn', 'news:vn:notice']);
    expect(json.paths).toEqual(['/en/newsroom', '/vi/local-information/vn/news/notice']);

    expect(mockRevalidateTag).toHaveBeenCalledWith('news', { expire: 0 });
    expect(mockRevalidateTag).toHaveBeenCalledWith('news:vn', { expire: 0 });
    expect(mockRevalidateTag).toHaveBeenCalledWith('news:vn:notice', { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith('/en/newsroom');
    expect(mockRevalidatePath).toHaveBeenCalledWith('/vi/local-information/vn/news/notice');
    expect(mockRevalidatePath).toHaveBeenCalledTimes(2);
  });
});

describe('Web CMS draft fetching support', () => {
  it('omits published filter, sets draft=true, disables cache, and forwards auth cookie in draft mode', async () => {
    const requests: Array<{ init?: RequestInit; url: string }> = [];
    const client = createCmsClient({
      baseURL: 'http://127.0.0.1:3001/api',
      cookie: 'payload-token=preview-jwt',
      fetch: async (input, init) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requests.push({ init, url });
        if (url.includes('/api/pages')) {
          const draftPage: Page = {
            id: 1,
            tenant: 2,
            title: 'Draft Preview Page',
            slug: 'preview-page',
            reviewStatus: 'draft',
            published: false,
            createdAt: '2026-12-19T00:00:00.000Z',
            updatedAt: '2026-12-19T00:00:00.000Z',
          };
          return jsonResponse({
            docs: [draftPage],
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
        const draftNews: News = {
          id: 2,
          tenant: 2,
          title: 'Draft Advisory',
          slug: 'preview-news',
          category: 'advisory',
          reviewStatus: 'draft',
          published: false,
          createdAt: '2026-12-19T00:00:00.000Z',
          updatedAt: '2026-12-19T00:00:00.000Z',
        };
        return jsonResponse({
          docs: [draftNews],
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

    const page = await getPublishedPageBySlug(
      'preview-page',
      { draft: true, locale: 'en', tenantId: 2 },
      client,
    );
    expect(page?.title).toBe('Draft Preview Page');

    const news = await getPublishedNewsBySlug(
      'preview-news',
      { draft: true, locale: 'en', tenantId: 2 },
      client,
    );
    expect(news?.title).toBe('Draft Advisory');

    for (const req of requests) {
      expect(req.url).toContain('draft=true');
      expect(decodeURIComponent(req.url)).not.toContain('published');
      expect(req.init?.cache).toBe('no-store');
      expect(new Headers(req.init?.headers).get('cookie')).toBe('payload-token=preview-jwt');
      expect(new Headers(req.init?.headers).get('authorization')).toBe('JWT preview-jwt');
    }
  });
});
