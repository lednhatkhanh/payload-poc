import crypto from 'node:crypto';
import type { Payload } from 'payload';
import { getPayload } from 'payload';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import {
  buildRevalidationTargets,
  dispatchRevalidationWebhook,
  signRevalidationPayload,
} from '../../src/hooks/revalidate.ts';
import {
  buildLivePreviewUrl,
  buildPreviewPath,
  resolveAuthCookieOptions,
} from '../../src/lib/preview.ts';
import config from '../../src/payload.config.ts';

function computeExpectedSignature(rawBody: string, secret: string): string {
  return `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
}

function readRequestBody(init?: RequestInit): string {
  return typeof init?.body === 'string' ? init.body : '';
}

describe('CMS live preview URL builder & auth cookie configuration', () => {
  it('builds localized preview paths for Global pages, Country pages, and News articles', () => {
    expect(
      buildPreviewPath({
        collectionSlug: 'pages',
        docSlug: 'home',
        isGlobal: true,
        locale: 'en',
        tenantSlug: 'global',
      }),
    ).toBe('/en');

    expect(
      buildPreviewPath({
        collectionSlug: 'pages',
        docSlug: 'about/sustainability',
        isGlobal: true,
        locale: 'ja',
        tenantSlug: 'global',
      }),
    ).toBe('/ja/about/sustainability');

    expect(
      buildPreviewPath({
        collectionSlug: 'pages',
        docSlug: 'home',
        isGlobal: false,
        locale: 'vi',
        tenantSlug: 'vn',
      }),
    ).toBe('/vi/local-information/vn');

    expect(
      buildPreviewPath({
        collectionSlug: 'pages',
        docSlug: 'local-offices',
        isGlobal: false,
        locale: 'vi',
        tenantSlug: 'vn',
      }),
    ).toBe('/vi/local-information/vn/local-offices');

    expect(
      buildPreviewPath({
        collectionSlug: 'news',
        docSlug: 'peak-season-advisory',
        isGlobal: true,
        locale: 'en',
        tenantSlug: 'global',
      }),
    ).toBe('/en/newsroom/global/peak-season-advisory');

    expect(
      buildPreviewPath({
        collectionSlug: 'news',
        docSlug: 'cat-lai-cutoff',
        isGlobal: false,
        locale: 'vi',
        tenantSlug: 'vn',
      }),
    ).toBe('/vi/local-information/vn/news/cat-lai-cutoff');
  });

  it('builds draft preview URLs targeting Web /api/draft and returns undefined without a slug', async () => {
    const missingSlug = await buildLivePreviewUrl({
      collectionSlug: 'pages',
      data: { title: 'Untitled Draft' },
      locale: 'en',
      previewSecret: 'test-draft-secret',
      webOrigin: 'https://web.example.com/',
    });
    expect(missingSlug).toBeUndefined();

    const url = await buildLivePreviewUrl({
      collectionSlug: 'pages',
      data: {
        slug: 'port-tariffs',
        tenant: { id: 42, slug: 'jp', isGlobal: false },
      },
      locale: 'ja',
      previewSecret: 'test-draft-secret',
      webOrigin: 'https://web.example.com/',
    });

    expect(url).toBeDefined();
    const parsed = new URL(url ?? '');
    expect(parsed.origin).toBe('https://web.example.com');
    expect(parsed.pathname).toBe('/api/draft');
    expect(parsed.searchParams.get('path')).toBe('/ja/local-information/jp/port-tariffs');
    expect(parsed.searchParams.get('previewSecret')).toBe('test-draft-secret');
  });

  it('resolves tenant slug via req.payload.findByID when tenant is an unpopulated ID', async () => {
    const findByID = vi
      .fn<() => Promise<{ id: number; isGlobal: boolean; slug: string }>>()
      .mockResolvedValue({ id: 7, slug: 'vn', isGlobal: false });
    const url = await buildLivePreviewUrl({
      collectionSlug: 'news',
      data: { slug: 'hai-phong-notice', tenant: 7 },
      locale: 'vi',
      previewSecret: 'secret-123',
      req: { payload: { findByID } } as unknown as Parameters<typeof buildLivePreviewUrl>[0]['req'],
      webOrigin: 'http://localhost:3000',
    });

    expect(findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'tenants',
        depth: 0,
        id: 7,
        overrideAccess: true,
      }),
    );
    const parsed = new URL(url ?? '');
    expect(parsed.searchParams.get('path')).toBe('/vi/local-information/vn/news/hai-phong-notice');
  });

  it('returns cross-site None+Secure cookies in HTTPS production and Lax non-secure locally', () => {
    expect(
      resolveAuthCookieOptions({ NODE_ENV: 'development', CMS_URL: 'http://localhost:3001' }),
    ).toEqual({
      sameSite: 'Lax',
      secure: false,
    });

    expect(
      resolveAuthCookieOptions({ NODE_ENV: 'production', CMS_URL: 'http://localhost:3001' }),
    ).toEqual({
      sameSite: 'Lax',
      secure: false,
    });

    expect(
      resolveAuthCookieOptions({ NODE_ENV: 'production', CMS_URL: 'https://cms.one-poc.example' }),
    ).toEqual({
      sameSite: 'None',
      secure: true,
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        CMS_URL: 'https://cms.136.81.119.34.nip.io',
        WEB_URL: 'https://web.136.81.119.34.nip.io',
      }),
    ).toEqual({
      domain: '136.81.119.34.nip.io',
      sameSite: 'None',
      secure: true,
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        CMS_URL: 'https://cms.one-poc.example',
        WEB_URL: 'https://web.one-poc.example',
      }),
    ).toEqual({
      domain: 'one-poc.example',
      sameSite: 'None',
      secure: true,
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        CMS_URL: 'https://a.nip.io',
        WEB_URL: 'https://b.nip.io',
      }),
    ).toEqual({
      sameSite: 'None',
      secure: true,
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        CMS_URL: 'https://payload-poc-cms-12345.asia-southeast1.run.app',
        WEB_URL: 'https://payload-poc-web-12345.asia-southeast1.run.app',
      }),
    ).toEqual({
      sameSite: 'None',
      secure: true,
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        CMS_URL: 'https://payload-poc-cms-abc-as.a.run.app',
        WEB_URL: 'https://payload-poc-web-abc-as.a.run.app',
      }),
    ).toEqual({
      sameSite: 'None',
      secure: true,
    });

    expect(
      resolveAuthCookieOptions({
        NODE_ENV: 'production',
        CMS_URL: 'https://cms.one-poc.example',
        WEB_URL: 'https://web.one-poc.example',
        COOKIE_DOMAIN: 'custom.one-poc.example',
      }),
    ).toEqual({
      domain: 'custom.one-poc.example',
      sameSite: 'None',
      secure: true,
    });
  });
});

describe('CMS revalidation webhook helper & signing', () => {
  it('computes deterministic HMAC-SHA256 webhook signatures', () => {
    const rawBody = JSON.stringify({ collection: 'pages', slug: 'home' });
    const secret = 'my-revalidation-secret';
    expect(signRevalidationPayload(rawBody, secret)).toBe(
      computeExpectedSignature(rawBody, secret),
    );
  });

  it('computes localized cache tags and paths for pages and news', () => {
    const pageTargets = buildRevalidationTargets({
      collection: 'pages',
      isGlobal: false,
      slug: 'local-offices',
      tenantSlug: 'vn',
    });
    expect(pageTargets.tags).toEqual(
      expect.arrayContaining(['pages', 'pages:vn', 'pages:vn:local-offices']),
    );
    expect(pageTargets.paths).toEqual(
      expect.arrayContaining([
        '/en/local-information/vn/local-offices',
        '/vi/local-information/vn/local-offices',
        '/ja/local-information/vn/local-offices',
        '/en/local-information/vn',
      ]),
    );

    const newsTargets = buildRevalidationTargets({
      collection: 'news',
      isGlobal: false,
      slug: 'typhoon-update',
      tenantSlug: 'jp',
    });
    expect(newsTargets.tags).toEqual(
      expect.arrayContaining(['news', 'news:jp', 'news:jp:typhoon-update']),
    );
    expect(newsTargets.paths).toEqual(
      expect.arrayContaining([
        '/en/newsroom',
        '/en/newsroom/jp/typhoon-update',
        '/ja/local-information/jp/news/typhoon-update',
        '/ja/local-information/jp',
      ]),
    );
  });

  it('dispatches a signed POST request via injected fetch', async () => {
    const fetchSpy = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ revalidated: true }), { status: 200 }));
    const secret = 'webhook-secret-xyz';

    const dispatched = await dispatchRevalidationWebhook({
      collection: 'pages',
      fetchImpl: fetchSpy,
      id: 99,
      isGlobal: true,
      operation: 'update',
      secret,
      slug: 'home',
      tenantSlug: 'global',
      webUrl: 'http://localhost:3000/',
    });

    expect(dispatched).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost:3000/api/revalidate');
    expect(init?.method).toBe('POST');

    const rawBody = typeof init?.body === 'string' ? init.body : '';
    const headers = new Headers(init?.headers);
    expect(headers.get('content-type')).toBe('application/json');
    expect(headers.get('x-revalidation-signature')).toBe(computeExpectedSignature(rawBody, secret));

    const payload = JSON.parse(rawBody) as {
      collection: string;
      operation: string;
      paths: string[];
      slug: string;
      tags: string[];
      tenantSlug: string;
    };
    expect(payload.collection).toBe('pages');
    expect(payload.operation).toBe('update');
    expect(payload.slug).toBe('home');
    expect(payload.tenantSlug).toBe('global');
    expect(payload.paths).toContain('/en');
    expect(payload.tags).toContain('pages:global:home');
  });
});

describe('CMS revalidation hook integration with Payload lifecycle', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);
  const testSecret = 'int-test-revalidation-secret-32chars!';
  const testWebUrl = 'http://127.0.0.1:3999';

  const origWebUrl = process.env.WEB_URL;
  const origSecret = process.env.REVALIDATION_SECRET;

  let vnTenantId: number;
  let fetchSpy: MockInstance<typeof globalThis.fetch>;
  const createdPageIds: number[] = [];
  const createdNewsIds: number[] = [];

  beforeAll(async () => {
    process.env.WEB_URL = testWebUrl;
    process.env.REVALIDATION_SECRET = testSecret;

    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Revalidate VN ${runId}`,
        slug: `rev-vn-${runId}`,
        countryCode: 'VN',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi'],
      },
    });
    vnTenantId = vnTenant.id;
  });

  afterEach(() => {
    fetchSpy?.mockRestore();
  });

  afterAll(async () => {
    for (const id of createdPageIds) {
      await payload
        .delete({
          collection: 'pages',
          id,
          overrideAccess: true,
          context: { disableRevalidate: true },
        })
        .catch(() => undefined);
    }
    for (const id of createdNewsIds) {
      await payload
        .delete({
          collection: 'news',
          id,
          overrideAccess: true,
          context: { disableRevalidate: true },
        })
        .catch(() => undefined);
    }
    if (vnTenantId) {
      await payload
        .delete({ collection: 'tenants', id: vnTenantId, overrideAccess: true })
        .catch(() => undefined);
    }
    if (origWebUrl === undefined) {
      delete process.env.WEB_URL;
    } else {
      process.env.WEB_URL = origWebUrl;
    }
    if (origSecret === undefined) {
      delete process.env.REVALIDATION_SECRET;
    } else {
      process.env.REVALIDATION_SECRET = origSecret;
    }
    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('dispatches signed webhook on published page create, update, and delete while skipping drafts', async () => {
    fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(
        async () => new Response(JSON.stringify({ revalidated: true }), { status: 200 }),
      );

    // Draft page creation must NOT dispatch revalidation
    const draftPage = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: 'Unpublished Draft Page',
        slug: `draft-page-${runId}`,
        tenant: vnTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    createdPageIds.push(draftPage.id);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Updating a draft while still unpublished must NOT dispatch revalidation
    await payload.update({
      collection: 'pages',
      id: draftPage.id,
      overrideAccess: true,
      data: { title: 'Still Draft' },
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    // Deleting an unpublished draft must NOT dispatch revalidation
    await payload.delete({
      collection: 'pages',
      id: draftPage.id,
      overrideAccess: true,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    createdPageIds.pop();

    // Publishing (create with _status: 'published') dispatches signed webhook
    const publishedPage = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: 'Published Tariffs',
        slug: `tariffs-${runId}`,
        tenant: vnTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    createdPageIds.push(publishedPage.id);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [createUrl, createInit] = fetchSpy.mock.calls[0] ?? [];
    expect(createUrl).toBe(`${testWebUrl}/api/revalidate`);
    const createBody = typeof createInit?.body === 'string' ? createInit.body : '';
    expect(new Headers(createInit?.headers).get('x-revalidation-signature')).toBe(
      computeExpectedSignature(createBody, testSecret),
    );
    expect(JSON.parse(createBody)).toMatchObject({
      collection: 'pages',
      operation: 'create',
      slug: `tariffs-${runId}`,
      tenantSlug: `rev-vn-${runId}`,
    });

    // Updating with req.query.autosave must NOT dispatch revalidation
    await payload.update({
      collection: 'pages',
      id: publishedPage.id,
      overrideAccess: true,
      req: { query: { autosave: 'true' } } as unknown as Parameters<
        typeof payload.update
      >[0]['req'],
      data: { title: 'Autosave Edit' },
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Normal update on published page dispatches webhook
    await payload.update({
      collection: 'pages',
      id: publishedPage.id,
      overrideAccess: true,
      data: { title: 'Published Tariffs Updated' },
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(JSON.parse(readRequestBody(fetchSpy.mock.calls[1]?.[1]))).toMatchObject({
      collection: 'pages',
      operation: 'update',
      slug: `tariffs-${runId}`,
    });

    // Deleting published page dispatches webhook
    await payload.delete({
      collection: 'pages',
      id: publishedPage.id,
      overrideAccess: true,
    });
    createdPageIds.pop();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(JSON.parse(readRequestBody(fetchSpy.mock.calls[2]?.[1]))).toMatchObject({
      collection: 'pages',
      operation: 'delete',
      slug: `tariffs-${runId}`,
    });
  });

  it('dispatches signed webhook on published news create and delete while skipping draft news', async () => {
    fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(
        async () => new Response(JSON.stringify({ revalidated: true }), { status: 200 }),
      );

    const draftNews = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: 'Internal Draft Advisory',
        slug: `draft-news-${runId}`,
        category: 'advisory',
        tenant: vnTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    createdNewsIds.push(draftNews.id);
    expect(fetchSpy).not.toHaveBeenCalled();

    const liveNews = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: 'Live Port Advisory',
        slug: `live-news-${runId}`,
        category: 'local-notice',
        tenant: vnTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
        publishedAt: '2026-12-19T00:00:00.000Z',
      },
    });
    createdNewsIds.push(liveNews.id);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const parsed = JSON.parse(readRequestBody(fetchSpy.mock.calls[0]?.[1])) as {
      collection: string;
      paths: string[];
      tags: string[];
    };
    expect(parsed.collection).toBe('news');
    expect(parsed.tags).toContain(`news:rev-vn-${runId}:live-news-${runId}`);
    expect(parsed.paths).toContain(`/en/local-information/rev-vn-${runId}/news/live-news-${runId}`);

    await payload.delete({
      collection: 'news',
      id: liveNews.id,
      overrideAccess: true,
    });
    createdNewsIds.pop();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
