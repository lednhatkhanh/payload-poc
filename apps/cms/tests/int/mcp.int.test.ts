import { handleEndpoints, getPayload, type Payload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

type JsonRpcResponse = {
  jsonrpc: string;
  id?: number | string | null;
  result?: {
    tools?: Array<{ name: string; description?: string }>;
    content?: Array<{ type: string; text: string }>;
    isError?: boolean;
  };
  error?: {
    code: number;
    message: string;
  };
};

type SummaryPayload = {
  locale: 'en' | 'vi' | 'ja';
  tenantCount: number;
  totals: {
    pages: number;
    publishedPages: number;
    draftPages: number;
    news: number;
    publishedNews: number;
    draftNews: number;
  };
  tenants: Array<{
    id: number | string;
    slug: string;
    name: string;
    countryCode: string | null;
    region: string | null;
    isGlobal: boolean;
    pages: {
      total: number;
      published: number;
      draft: number;
    };
    news: {
      total: number;
      published: number;
      draft: number;
    };
  }>;
};

async function callMcp(body: Record<string, unknown>, authorization?: string): Promise<Response> {
  const headers = new Headers({
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
  });
  if (authorization !== undefined) {
    headers.set('authorization', authorization);
  }

  return await handleEndpoints({
    config,
    request: new Request('http://localhost:3001/api/mcp', {
      body: JSON.stringify(body),
      headers,
      method: 'POST',
    }),
  });
}

async function parseMcpResponse(response: Response): Promise<JsonRpcResponse> {
  const contentType = response.headers.get('content-type') ?? '';
  const raw = await response.text();

  if (contentType.includes('text/event-stream')) {
    const dataLines = raw
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice('data:'.length).trim())
      .filter(Boolean);

    const lastLine = dataLines.at(-1);
    if (!lastLine) {
      throw new Error(`Expected JSON-RPC SSE data line, received:\n${raw}`);
    }
    return JSON.parse(lastLine) as JsonRpcResponse;
  }

  return JSON.parse(raw) as JsonRpcResponse;
}

function getTextContent(rpc: JsonRpcResponse): string {
  return rpc.result?.content?.map((entry) => entry.text).join('\n') ?? '';
}

function extractCreatedId(text: string): number {
  const match = /```json\n([\s\S]*?)\n```/.exec(text);
  if (!match?.[1]) {
    throw new Error(`Could not find JSON block in MCP tool response:\n${text}`);
  }
  const parsed = JSON.parse(match[1]) as { id: number };
  return parsed.id;
}

describe('Tenant-scoped Payload MCP server (/api/mcp)', () => {
  let payload: Payload;
  const runId = `mcp-${Date.now().toString(36)}`;

  const globalSlug = `global-${runId}`;
  const vnSlug = `vn-${runId}`;
  const jpSlug = `jp-${runId}`;

  const globalAdminApiKey = `mcp-key-global-admin-${runId}`;
  const vnEditorApiKey = `mcp-key-vn-editor-${runId}`;

  let globalTenantId: number;
  let vnTenantId: number;
  let jpTenantId: number;

  let globalAdminId: number;
  let vnEditorId: number;

  let globalAdminKeyId: number;
  let vnEditorKeyId: number;

  let globalPublishedPageId: number;
  let vnPublishedPageId: number;
  let vnDraftPageId: number;
  let jpPublishedPageId: number;
  let jpDraftPageId: number;

  let globalNewsId: number;
  let vnPublishedNewsId: number;
  let jpDraftNewsId: number;

  const createdPageIds: number[] = [];
  const createdNewsIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const globalTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Global ${runId}`,
        slug: globalSlug,
        isGlobal: true,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi', 'ja'],
      },
    });
    globalTenantId = globalTenant.id;

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam ${runId}`,
        slug: vnSlug,
        countryCode: 'VN',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi'],
      },
    });
    vnTenantId = vnTenant.id;

    const jpTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Japan ${runId}`,
        slug: jpSlug,
        countryCode: 'JP',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'ja'],
      },
    });
    jpTenantId = jpTenant.id;

    const globalAdmin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `global-admin-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Global Admin',
        globalRoles: ['global-admin'],
      },
    });
    globalAdminId = globalAdmin.id;

    const vnEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `vn-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Vietnam Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });
    vnEditorId = vnEditor.id;

    const fullPermissions = {
      pages: { create: true, find: true, update: true },
      news: { create: true, find: true, update: true },
      tenants: { find: true },
      'payload-mcp-tool': { shippingPortalSummary: true },
    };

    const adminKeyDoc = await payload.create({
      collection: 'payload-mcp-api-keys',
      overrideAccess: true,
      data: {
        apiKey: globalAdminApiKey,
        description: 'Global Admin MCP test key',
        enableAPIKey: true,
        label: `Global Admin Key ${runId}`,
        user: globalAdminId,
        ...fullPermissions,
      },
    });
    globalAdminKeyId = adminKeyDoc.id;

    const vnKeyDoc = await payload.create({
      collection: 'payload-mcp-api-keys',
      overrideAccess: true,
      data: {
        apiKey: vnEditorApiKey,
        description: 'Vietnam Editor MCP test key',
        enableAPIKey: true,
        label: `Vietnam Editor Key ${runId}`,
        user: vnEditorId,
        ...fullPermissions,
      },
    });
    vnEditorKeyId = vnKeyDoc.id;

    // Seed Pages: Global (1 pub), VN (1 pub, 1 draft), JP (1 pub, 1 draft)
    const globalPage = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: `Global Corporate Overview ${runId}`,
        slug: `overview-${runId}`,
        tenant: globalTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    globalPublishedPageId = globalPage.id;
    createdPageIds.push(globalPage.id);

    const vnPubPage = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: `Vietnam Port Guide ${runId}`,
        slug: `port-guide-${runId}`,
        tenant: vnTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    vnPublishedPageId = vnPubPage.id;
    createdPageIds.push(vnPubPage.id);

    const vnDraft = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: `Vietnam Draft Tariff ${runId}`,
        slug: `draft-tariff-${runId}`,
        tenant: vnTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    vnDraftPageId = vnDraft.id;
    createdPageIds.push(vnDraft.id);

    const jpPubPage = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: `Japan Terminal Notice ${runId}`,
        slug: `terminal-notice-${runId}`,
        tenant: jpTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    jpPublishedPageId = jpPubPage.id;
    createdPageIds.push(jpPubPage.id);

    const jpDraft = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: `Japan Internal Draft ${runId}`,
        slug: `internal-draft-${runId}`,
        tenant: jpTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    jpDraftPageId = jpDraft.id;
    createdPageIds.push(jpDraft.id);

    // Seed News: Global (1 pub), VN (1 pub), JP (1 draft)
    const globalNews = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: `Global Sustainability Update ${runId}`,
        slug: `global-news-${runId}`,
        category: 'sustainability',
        tenant: globalTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    globalNewsId = globalNews.id;
    createdNewsIds.push(globalNews.id);

    const vnNews = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: `Vietnam Hai Phong Advisory ${runId}`,
        slug: `vn-advisory-${runId}`,
        category: 'advisory',
        tenant: vnTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    vnPublishedNewsId = vnNews.id;
    createdNewsIds.push(vnNews.id);

    const jpNews = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: `Japan Draft Customs Notice ${runId}`,
        slug: `jp-customs-${runId}`,
        category: 'local-notice',
        tenant: jpTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    jpDraftNewsId = jpNews.id;
    createdNewsIds.push(jpNews.id);
  });

  afterAll(async () => {
    for (const id of createdPageIds) {
      await payload
        .delete({ collection: 'pages', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdNewsIds) {
      await payload.delete({ collection: 'news', id, overrideAccess: true }).catch(() => undefined);
    }
    for (const id of [globalAdminKeyId, vnEditorKeyId]) {
      if (id) {
        await payload
          .delete({ collection: 'payload-mcp-api-keys', id, overrideAccess: true })
          .catch(() => undefined);
      }
    }
    for (const id of [globalAdminId, vnEditorId]) {
      if (id) {
        await payload
          .delete({ collection: 'users', id, overrideAccess: true })
          .catch(() => undefined);
      }
    }
    for (const id of [globalTenantId, vnTenantId, jpTenantId]) {
      if (id) {
        await payload
          .delete({ collection: 'tenants', id, overrideAccess: true })
          .catch(() => undefined);
      }
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('rejects unauthenticated requests without an Authorization header with HTTP 401', async () => {
    const response = await callMcp({
      id: 1,
      jsonrpc: '2.0',
      method: 'tools/list',
      params: {},
    });

    expect(response.status).toBe(401);
  });

  it.for([
    ['invalid Bearer token', 'Bearer not-a-valid-key'],
    ['invalid users API-Key token', 'users API-Key not-a-valid-key'],
    ['empty Bearer token', 'Bearer   '],
    ['unsupported auth scheme', 'Basic dXNlcjpwYXNz'],
    ['raw token without scheme', 'raw-token-value'],
  ])('rejects %s with HTTP 401', async ([, headerValue]) => {
    const response = await callMcp(
      {
        id: 2,
        jsonrpc: '2.0',
        method: 'tools/list',
        params: {},
      },
      headerValue,
    );

    expect(response.status).toBe(401);
  });

  it('exposes scoped collection tools and shippingPortalSummary for both Bearer and users API-Key headers', async () => {
    const bearerRes = await callMcp(
      {
        id: 3,
        jsonrpc: '2.0',
        method: 'tools/list',
        params: {},
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(bearerRes.status).toBe(200);
    const bearerRpc = await parseMcpResponse(bearerRes);
    const toolNames = (bearerRpc.result?.tools ?? []).map((tool) => tool.name);

    expect(toolNames).toEqual(
      expect.arrayContaining([
        'findPages',
        'createPages',
        'updatePages',
        'findNews',
        'createNews',
        'updateNews',
        'findTenants',
        'shippingPortalSummary',
      ]),
    );
    expect(toolNames).not.toContain('deletePages');
    expect(toolNames).not.toContain('deleteNews');
    expect(toolNames).not.toContain('createTenants');
    expect(toolNames).not.toContain('updateTenants');
    expect(toolNames).not.toContain('deleteTenants');

    const apiKeyRes = await callMcp(
      {
        id: 4,
        jsonrpc: '2.0',
        method: 'tools/list',
        params: {},
      },
      `users API-Key ${globalAdminApiKey}`,
    );
    expect(apiKeyRes.status).toBe(200);
    const apiKeyRpc = await parseMcpResponse(apiKeyRes);
    expect((apiKeyRpc.result?.tools ?? []).map((tool) => tool.name)).toContain(
      'shippingPortalSummary',
    );
  });

  it('scopes Country Editor reads, draft creation, and writes strictly to its assigned tenant', async () => {
    // 1. findTenants only returns Vietnam
    const tenantsRes = await callMcp(
      {
        id: 10,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'findTenants',
          arguments: {
            where: JSON.stringify({ slug: { in: [globalSlug, vnSlug, jpSlug] } }),
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(tenantsRes.status).toBe(200);
    const tenantsText = getTextContent(await parseMcpResponse(tenantsRes));
    expect(tenantsText).toContain(vnSlug);
    expect(tenantsText).not.toContain(jpSlug);
    expect(tenantsText).not.toContain(globalSlug);

    // 2. findPages only returns Vietnam pages
    const pagesRes = await callMcp(
      {
        id: 11,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'findPages',
          arguments: {
            where: JSON.stringify({
              id: {
                in: [
                  globalPublishedPageId,
                  vnPublishedPageId,
                  vnDraftPageId,
                  jpPublishedPageId,
                  jpDraftPageId,
                ],
              },
            }),
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(pagesRes.status).toBe(200);
    const pagesText = getTextContent(await parseMcpResponse(pagesRes));
    expect(pagesText).toContain('Total: 2 documents');
    expect(pagesText).toContain(`Vietnam Port Guide ${runId}`);
    expect(pagesText).toContain(`Vietnam Draft Tariff ${runId}`);
    expect(pagesText).not.toContain(`Japan Terminal Notice ${runId}`);
    expect(pagesText).not.toContain(`Global Corporate Overview ${runId}`);

    // 3. findPages by Japan ID does not leak content
    const jpPageByIdRes = await callMcp(
      {
        id: 12,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'findPages',
          arguments: { id: jpPublishedPageId },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    const jpPageByIdText = getTextContent(await parseMcpResponse(jpPageByIdRes));
    expect(jpPageByIdText).toMatch(/not found/i);
    expect(jpPageByIdText).not.toContain(`Japan Terminal Notice ${runId}`);

    // 4. findNews by Japan ID does not leak content
    const jpNewsByIdRes = await callMcp(
      {
        id: 13,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'findNews',
          arguments: { id: jpDraftNewsId },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    const jpNewsByIdText = getTextContent(await parseMcpResponse(jpNewsByIdRes));
    expect(jpNewsByIdText).toMatch(/not found/i);
    expect(jpNewsByIdText).not.toContain(`Japan Draft Customs Notice ${runId}`);

    // 5. createPages creates a draft in Vietnam tenant
    const createDraftPageRes = await callMcp(
      {
        id: 14,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'createPages',
          arguments: {
            title: `Vietnam MCP Draft ${runId}`,
            slug: `vn-mcp-draft-${runId}`,
            tenant: vnTenantId,
            reviewStatus: 'draft',
            published: false,
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(createDraftPageRes.status).toBe(200);
    const createDraftPageText = getTextContent(await parseMcpResponse(createDraftPageRes));
    expect(createDraftPageText).toContain('Resource created successfully');
    const createdVnPageId = extractCreatedId(createDraftPageText);
    createdPageIds.push(createdVnPageId);

    const persistedVnPage = await payload.findByID({
      collection: 'pages',
      id: createdVnPageId,
      depth: 0,
      overrideAccess: true,
    });
    expect(persistedVnPage.published).toBe(false);
    expect(persistedVnPage.tenant).toBe(vnTenantId);

    // 6. createNews creates a draft in Vietnam tenant
    const createDraftNewsRes = await callMcp(
      {
        id: 15,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'createNews',
          arguments: {
            title: `Vietnam MCP News Draft ${runId}`,
            slug: `vn-mcp-news-${runId}`,
            category: 'advisory',
            tenant: vnTenantId,
            reviewStatus: 'draft',
            published: false,
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(createDraftNewsRes.status).toBe(200);
    const createDraftNewsText = getTextContent(await parseMcpResponse(createDraftNewsRes));
    expect(createDraftNewsText).toContain('Resource created successfully');
    const createdVnNewsId = extractCreatedId(createDraftNewsText);
    createdNewsIds.push(createdVnNewsId);

    // 7. createPages in Japan tenant is rejected
    const rogueCreateRes = await callMcp(
      {
        id: 16,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'createPages',
          arguments: {
            title: `Unauthorized JP Page ${runId}`,
            slug: `unauth-jp-${runId}`,
            tenant: jpTenantId,
            reviewStatus: 'draft',
            published: false,
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    const rogueCreateText = getTextContent(await parseMcpResponse(rogueCreateRes));
    expect(rogueCreateText).toMatch(/error|invalid|not allowed/i);

    const rogueCheck = await payload.find({
      collection: 'pages',
      overrideAccess: true,
      where: { slug: { equals: `unauth-jp-${runId}` } },
    });
    expect(rogueCheck.totalDocs).toBe(0);

    // 8. updatePages cannot modify or publish Japan's draft page
    const rogueUpdatePageRes = await callMcp(
      {
        id: 17,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'updatePages',
          arguments: {
            id: jpDraftPageId,
            title: 'Tampered Japan Draft',
            published: true,
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    const rogueUpdatePageText = getTextContent(await parseMcpResponse(rogueUpdatePageRes));
    expect(rogueUpdatePageText).toMatch(/error|not allowed|forbidden/i);

    const untouchedJpDraft = await payload.findByID({
      collection: 'pages',
      id: jpDraftPageId,
      overrideAccess: true,
    });
    expect(untouchedJpDraft.title).toBe(`Japan Internal Draft ${runId}`);
    expect(untouchedJpDraft.published).toBe(false);

    // 9. updateNews cannot publish Japan's draft news article
    const rogueUpdateNewsRes = await callMcp(
      {
        id: 18,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'updateNews',
          arguments: {
            id: jpDraftNewsId,
            published: true,
          },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    const rogueUpdateNewsText = getTextContent(await parseMcpResponse(rogueUpdateNewsRes));
    expect(rogueUpdateNewsText).toMatch(/error|not allowed|forbidden/i);

    const untouchedJpNews = await payload.findByID({
      collection: 'news',
      id: jpDraftNewsId,
      overrideAccess: true,
    });
    expect(untouchedJpNews.published).toBe(false);
  });

  it('allows Global Admin to query across Global and Country tenants and summarize all visible counts', async () => {
    const findTenantsRes = await callMcp(
      {
        id: 20,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'findTenants',
          arguments: {
            where: JSON.stringify({ slug: { in: [globalSlug, vnSlug, jpSlug] } }),
          },
        },
      },
      `Bearer ${globalAdminApiKey}`,
    );
    expect(findTenantsRes.status).toBe(200);
    const tenantsText = getTextContent(await parseMcpResponse(findTenantsRes));
    expect(tenantsText).toContain(globalSlug);
    expect(tenantsText).toContain(vnSlug);
    expect(tenantsText).toContain(jpSlug);

    const findNewsRes = await callMcp(
      {
        id: 21,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'findNews',
          arguments: {
            where: JSON.stringify({
              id: { in: [globalNewsId, vnPublishedNewsId, jpDraftNewsId] },
            }),
          },
        },
      },
      `Bearer ${globalAdminApiKey}`,
    );
    const newsText = getTextContent(await parseMcpResponse(findNewsRes));
    expect(newsText).toContain('Total: 3 documents');

    const summaryRes = await callMcp(
      {
        id: 22,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'shippingPortalSummary',
          arguments: { locale: 'en' },
        },
      },
      `Bearer ${globalAdminApiKey}`,
    );
    expect(summaryRes.status).toBe(200);
    const summary = JSON.parse(
      getTextContent(await parseMcpResponse(summaryRes)),
    ) as SummaryPayload;

    const ourTenants = summary.tenants.filter((tenant) =>
      [globalSlug, vnSlug, jpSlug].includes(tenant.slug),
    );
    expect(ourTenants).toHaveLength(3);

    const globalRow = ourTenants.find((tenant) => tenant.slug === globalSlug);
    const vnRow = ourTenants.find((tenant) => tenant.slug === vnSlug);
    const jpRow = ourTenants.find((tenant) => tenant.slug === jpSlug);

    expect(globalRow?.pages).toEqual({ total: 1, published: 1, draft: 0 });
    expect(globalRow?.news).toEqual({ total: 1, published: 1, draft: 0 });

    // Vietnam includes the seeded docs plus the 2 drafts created by the previous MCP test
    expect(vnRow?.pages).toEqual({ total: 3, published: 1, draft: 2 });
    expect(vnRow?.news).toEqual({ total: 2, published: 1, draft: 1 });

    expect(jpRow?.pages).toEqual({ total: 2, published: 1, draft: 1 });
    expect(jpRow?.news).toEqual({ total: 1, published: 0, draft: 1 });

    // Optional tenantSlug filter works for Global Admin
    const jpOnlySummaryRes = await callMcp(
      {
        id: 23,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'shippingPortalSummary',
          arguments: { locale: 'ja', tenantSlug: jpSlug },
        },
      },
      `Bearer ${globalAdminApiKey}`,
    );
    expect(jpOnlySummaryRes.status).toBe(200);
    const jpOnlySummary = JSON.parse(
      getTextContent(await parseMcpResponse(jpOnlySummaryRes)),
    ) as SummaryPayload;
    expect(jpOnlySummary.locale).toBe('ja');
    expect(jpOnlySummary.tenantCount).toBe(1);
    expect(jpOnlySummary.tenants[0]?.slug).toBe(jpSlug);
    expect(jpOnlySummary.totals).toEqual({
      pages: 2,
      publishedPages: 1,
      draftPages: 1,
      news: 1,
      publishedNews: 0,
      draftNews: 1,
    });
  });

  it('prevents Country Editor from seeing other tenants counts via shippingPortalSummary', async () => {
    const vnSummaryRes = await callMcp(
      {
        id: 30,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'shippingPortalSummary',
          arguments: {},
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(vnSummaryRes.status).toBe(200);
    const vnSummary = JSON.parse(
      getTextContent(await parseMcpResponse(vnSummaryRes)),
    ) as SummaryPayload;

    expect(vnSummary.tenantCount).toBe(1);
    expect(vnSummary.tenants[0]?.slug).toBe(vnSlug);
    expect(vnSummary.totals).toEqual({
      pages: 3,
      publishedPages: 1,
      draftPages: 2,
      news: 2,
      publishedNews: 1,
      draftNews: 1,
    });

    // Attempting to query another tenantSlug yields zero visible tenants and zero counts
    const jpAttemptRes = await callMcp(
      {
        id: 31,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'shippingPortalSummary',
          arguments: { tenantSlug: jpSlug },
        },
      },
      `Bearer ${vnEditorApiKey}`,
    );
    expect(jpAttemptRes.status).toBe(200);
    const jpAttempt = JSON.parse(
      getTextContent(await parseMcpResponse(jpAttemptRes)),
    ) as SummaryPayload;

    expect(jpAttempt.tenantCount).toBe(0);
    expect(jpAttempt.tenants).toEqual([]);
    expect(jpAttempt.totals).toEqual({
      pages: 0,
      publishedPages: 0,
      draftPages: 0,
      news: 0,
      publishedNews: 0,
      draftNews: 0,
    });
  });
});
