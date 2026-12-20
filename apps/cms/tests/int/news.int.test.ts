import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

function makeRichText(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: 'ltr' as const,
          format: '' as const,
          indent: 0,
          textFormat: 0,
          textStyle: '',
          children: [
            {
              type: 'text',
              version: 1,
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
            },
          ],
        },
      ],
    },
  };
}

describe('CMS news collection, multi-tenancy, localization, and composite index', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);

  let globalTenantId: number;
  let vnTenantId: number;
  let jpTenantId: number;

  let globalAdminId: number;
  let vnEditorId: number;
  let jpEditorId: number;

  const createdNewsIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const globalTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Global News ${runId}`,
        slug: `global-news-${runId}`,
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
        name: `Vietnam News ${runId}`,
        slug: `vn-news-${runId}`,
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
        name: `Japan News ${runId}`,
        slug: `jp-news-${runId}`,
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
        email: `news-global-admin-${runId}@example.com`,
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
        email: `news-vn-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Vietnam Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });
    vnEditorId = vnEditor.id;

    const jpEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `news-jp-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Japan Editor',
        tenants: [{ tenant: jpTenantId, roles: ['editor'] }],
      },
    });
    jpEditorId = jpEditor.id;
  });

  afterAll(async () => {
    for (const id of createdNewsIds) {
      await payload.delete({ collection: 'news', id, overrideAccess: true }).catch(() => undefined);
    }
    for (const id of [globalAdminId, vnEditorId, jpEditorId]) {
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

  it('creates a composite PostgreSQL index on news (tenant_id, published, published_at)', async () => {
    const db = payload.db as {
      pool?: {
        query: (
          sql: string,
          params?: unknown[],
        ) => Promise<{ rows: Array<{ indexdef: string; indexname: string }> }>;
      };
    };

    const result = await db.pool?.query(
      `SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'news'`,
    );
    const indexes = result?.rows ?? [];

    const compositeIndex = indexes.find(
      (idx) =>
        idx.indexdef.includes('tenant_id') &&
        idx.indexdef.includes('published') &&
        idx.indexdef.includes('published_at'),
    );

    expect(compositeIndex).toBeDefined();
    expect(compositeIndex?.indexdef).toMatch(/\(.*tenant_id.*,\s*published.*,\s*published_at.*\)/);
  });

  it('scopes country editors strictly to their assigned tenant for create, read, update, and delete', async () => {
    const vnEditor = await payload.findByID({
      collection: 'users',
      id: vnEditorId,
      overrideAccess: true,
    });
    const jpEditor = await payload.findByID({
      collection: 'users',
      id: jpEditorId,
      overrideAccess: true,
    });
    const globalAdmin = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });

    const vnDoc = await payload.create({
      collection: 'news',
      user: vnEditor,
      overrideAccess: false,
      locale: 'en',
      data: {
        title: 'Cat Lai Gate Cut-off Update',
        slug: `cat-lai-cutoff-${runId}`,
        category: 'local-notice',
        tenant: vnTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
        publishedAt: '2026-12-10T08:00:00.000Z',
        summary: 'Updated export CY closing hours at Cat Lai Terminal.',
        content: makeRichText('Export CY closing is moved two hours earlier.'),
      },
    });
    createdNewsIds.push(vnDoc.id);

    // Vietnam editor cannot create news inside Japan tenant
    await expect(
      payload.create({
        collection: 'news',
        user: vnEditor,
        overrideAccess: false,
        data: {
          title: 'Unauthorized Japan Notice',
          slug: `unauth-jp-${runId}`,
          category: 'advisory',
          tenant: jpTenantId,
          reviewStatus: 'draft',
          _status: 'draft',
          published: false,
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Vietnam editor cannot update or delete Japan news
    const jpDoc = await payload.create({
      collection: 'news',
      user: jpEditor,
      overrideAccess: false,
      data: {
        title: 'Yokohama Terminal Maintenance',
        slug: `yokohama-maint-${runId}`,
        category: 'service-update',
        tenant: jpTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
        publishedAt: '2026-12-12T08:00:00.000Z',
      },
    });
    createdNewsIds.push(jpDoc.id);

    // Reading as Vietnam editor only returns Vietnam doc
    const vnVisible = await payload.find({
      collection: 'news',
      user: vnEditor,
      overrideAccess: false,
      where: {
        id: { in: [vnDoc.id, jpDoc.id] },
      },
    });
    expect(vnVisible.docs.map((d) => d.id)).toEqual([vnDoc.id]);

    // Vietnam editor cannot update Japan doc
    await expect(
      payload.update({
        collection: 'news',
        id: jpDoc.id,
        user: vnEditor,
        overrideAccess: false,
        data: { title: 'Tampered JP Title' },
      }),
    ).rejects.toThrow(/not allowed/i);

    // Vietnam editor cannot delete Japan doc
    await expect(
      payload.delete({
        collection: 'news',
        id: jpDoc.id,
        user: vnEditor,
        overrideAccess: false,
      }),
    ).rejects.toThrow(/not allowed/i);

    // Vietnam editor can update their own doc
    const updatedVn = await payload.update({
      collection: 'news',
      id: vnDoc.id,
      user: vnEditor,
      overrideAccess: false,
      data: { title: 'Cat Lai Gate Cut-off Revised' },
    });
    expect(updatedVn.title).toBe('Cat Lai Gate Cut-off Revised');

    // Global admin sees both tenants
    const globalVisible = await payload.find({
      collection: 'news',
      user: globalAdmin,
      overrideAccess: false,
      where: {
        id: { in: [vnDoc.id, jpDoc.id] },
      },
    });
    expect(globalVisible.docs).toHaveLength(2);

    // Vietnam editor can delete their own temporary doc
    const tempVn = await payload.create({
      collection: 'news',
      user: vnEditor,
      overrideAccess: false,
      data: {
        title: 'Temp VN Draft',
        slug: `temp-vn-${runId}`,
        category: 'local-notice',
        tenant: vnTenantId,
        reviewStatus: 'draft',
        published: false,
      },
    });
    const deleted = await payload.delete({
      collection: 'news',
      id: tempVn.id,
      user: vnEditor,
      overrideAccess: false,
    });
    expect(deleted.id).toBe(tempVn.id);
  });

  it('distinguishes Newsroom cross-tenant queries from country-only queries and hides unpublished docs', async () => {
    const globalPublished = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: 'Global Sustainability Report',
        slug: `shared-slug-${runId}`,
        category: 'sustainability',
        tenant: globalTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
        publishedAt: '2026-12-18T10:00:00.000Z',
        summary: 'Fleet decarbonization milestones for 2026.',
      },
    });
    createdNewsIds.push(globalPublished.id);

    // Same slug allowed in a different tenant
    const vnPublished = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: 'Vietnam Peak Season Advisory',
        slug: `shared-slug-${runId}`,
        category: 'advisory',
        tenant: vnTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
        publishedAt: '2026-12-17T10:00:00.000Z',
      },
    });
    createdNewsIds.push(vnPublished.id);

    const vnDraft = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: 'Vietnam Internal Draft',
        slug: `vn-draft-${runId}`,
        category: 'advisory',
        tenant: vnTenantId,
        reviewStatus: 'draft',
        published: false,
        publishedAt: '2026-12-19T10:00:00.000Z',
      },
    });
    createdNewsIds.push(vnDraft.id);

    const jpPublished = await payload.create({
      collection: 'news',
      overrideAccess: true,
      data: {
        title: 'Japan Press Release',
        slug: `jp-press-${runId}`,
        category: 'press-release',
        tenant: jpTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
        publishedAt: '2026-12-16T10:00:00.000Z',
      },
    });
    createdNewsIds.push(jpPublished.id);

    // Duplicate slug within same tenant must fail validation
    await expect(
      payload.create({
        collection: 'news',
        overrideAccess: true,
        data: {
          title: 'Duplicate VN Slug',
          slug: `shared-slug-${runId}`,
          category: 'advisory',
          tenant: vnTenantId,
          reviewStatus: 'approved',
          _status: 'published',
          published: true,
        },
      }),
    ).rejects.toMatchObject({
      name: 'ValidationError',
      data: {
        errors: expect.arrayContaining([
          expect.objectContaining({
            path: 'slug',
            message: expect.stringMatching(/already exists for this tenant/),
          }),
        ]),
      },
    });

    // Public Newsroom cross-tenant query returns all published across Global + VN + JP, sorted newest first
    const newsroom = await payload.find({
      collection: 'news',
      overrideAccess: false,
      sort: '-publishedAt',
      where: {
        id: { in: [globalPublished.id, vnPublished.id, vnDraft.id, jpPublished.id] },
      },
    });
    expect(newsroom.docs.map((d) => d.id)).toEqual([
      globalPublished.id,
      vnPublished.id,
      jpPublished.id,
    ]);

    // Country-only public query returns only published Vietnam news
    const vnOnly = await payload.find({
      collection: 'news',
      overrideAccess: false,
      sort: '-publishedAt',
      where: {
        and: [
          { tenant: { equals: vnTenantId } },
          { id: { in: [globalPublished.id, vnPublished.id, vnDraft.id, jpPublished.id] } },
        ],
      },
    });
    expect(vnOnly.docs.map((d) => d.id)).toEqual([vnPublished.id]);
  });

  it('localizes title, summary, and content across en, vi, ja with fallback to en', async () => {
    const created = await payload.create({
      collection: 'news',
      overrideAccess: true,
      locale: 'en',
      data: {
        title: 'Asia-Europe Service Upgrade',
        slug: `ae-upgrade-${runId}`,
        category: 'service-update',
        tenant: globalTenantId,
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
        publishedAt: '2026-12-15T09:00:00.000Z',
        summary: 'Enhanced weekly transit times connecting Asia and Europe.',
        content: makeRichText('New direct call added in Ho Chi Minh City.'),
      },
    });
    createdNewsIds.push(created.id);

    await payload.update({
      collection: 'news',
      id: created.id,
      overrideAccess: true,
      locale: 'vi',
      data: {
        title: 'Nâng cấp tuyến Á-Âu',
        summary: 'Cải thiện thời gian vận chuyển hàng tuần giữa châu Á và châu Âu.',
        content: makeRichText('Bổ sung cảng ghé trực tiếp tại TP. Hồ Chí Minh.'),
      },
    });

    const viDoc = await payload.findByID({
      collection: 'news',
      id: created.id,
      locale: 'vi',
      fallbackLocale: 'en',
      overrideAccess: false,
    });
    expect(viDoc.title).toBe('Nâng cấp tuyến Á-Âu');
    expect(viDoc.summary).toBe('Cải thiện thời gian vận chuyển hàng tuần giữa châu Á và châu Âu.');

    // ja was not provided, so it falls back to en
    const jaFallbackDoc = await payload.findByID({
      collection: 'news',
      id: created.id,
      locale: 'ja',
      fallbackLocale: 'en',
      overrideAccess: false,
    });
    expect(jaFallbackDoc.title).toBe('Asia-Europe Service Upgrade');
    expect(jaFallbackDoc.summary).toBe('Enhanced weekly transit times connecting Asia and Europe.');
  });
});
