import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

describe('CMS multi-tenancy & role isolation boundary', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);

  let globalTenantId: number;
  let vnTenantId: number;
  let jpTenantId: number;

  let globalAdminId: number;
  let globalReviewerId: number;
  let vnEditorId: number;
  let jpEditorId: number;

  const createdPageIds: number[] = [];
  const createdSettingsIds: number[] = [];
  const createdNavIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const globalTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Global ${runId}`,
        slug: `global-${runId}`,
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
        slug: `vn-${runId}`,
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
        slug: `jp-${runId}`,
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

    const globalReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `global-reviewer-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Global Reviewer',
        globalRoles: ['global-reviewer'],
      },
    });
    globalReviewerId = globalReviewer.id;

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

    const jpEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `jp-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Japan Editor',
        tenants: [{ tenant: jpTenantId, roles: ['editor'] }],
      },
    });
    jpEditorId = jpEditor.id;
  });

  afterAll(async () => {
    for (const id of createdPageIds) {
      await payload
        .delete({ collection: 'pages', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdSettingsIds) {
      await payload
        .delete({ collection: 'site-settings', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdNavIds) {
      await payload
        .delete({ collection: 'navigation', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of [globalAdminId, globalReviewerId, vnEditorId, jpEditorId]) {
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

  it('allows Global Admins and Global Reviewers to read across all tenants while restricting Country users to assigned tenants', async () => {
    const globalAdmin = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });
    const globalReviewer = await payload.findByID({
      collection: 'users',
      id: globalReviewerId,
      overrideAccess: true,
    });
    const vnEditor = await payload.findByID({
      collection: 'users',
      id: vnEditorId,
      overrideAccess: true,
    });

    const tenantSlugs = [`global-${runId}`, `vn-${runId}`, `jp-${runId}`];

    const adminTenants = await payload.find({
      collection: 'tenants',
      overrideAccess: false,
      user: globalAdmin,
      where: { slug: { in: tenantSlugs } },
    });
    expect(adminTenants.docs).toHaveLength(3);

    const reviewerTenants = await payload.find({
      collection: 'tenants',
      overrideAccess: false,
      user: globalReviewer,
      where: { slug: { in: tenantSlugs } },
    });
    expect(reviewerTenants.docs).toHaveLength(3);

    const vnTenants = await payload.find({
      collection: 'tenants',
      overrideAccess: false,
      user: vnEditor,
      where: { slug: { in: tenantSlugs } },
    });
    expect(vnTenants.docs).toHaveLength(1);
    expect(vnTenants.docs[0]?.id).toBe(vnTenantId);
  });

  it('enforces tenant isolation on pages across read, create, update, delete, and version queries', async () => {
    const globalAdmin = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });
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

    // Global Admin can create pages for any tenant
    const vnPage = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: vnEditor,
      data: {
        title: 'Vietnam Local Guide',
        slug: `local-guide-${runId}`,
        tenant: vnTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    createdPageIds.push(vnPage.id);

    const jpPage = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: jpEditor,
      data: {
        title: 'Japan Local Guide',
        slug: `local-guide-${runId}`,
        tenant: jpTenantId,
        reviewStatus: 'draft',
        _status: 'draft',
        published: false,
      },
    });
    createdPageIds.push(jpPage.id);

    // Same slug allowed across different tenants
    expect(vnPage.slug).toBe(jpPage.slug);

    // Global Admin sees both pages
    const adminPages = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      user: globalAdmin,
      where: { slug: { equals: `local-guide-${runId}` } },
    });
    expect(adminPages.docs).toHaveLength(2);

    // Vietnam Editor only sees Vietnam page
    const vnVisiblePages = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      user: vnEditor,
      where: { slug: { equals: `local-guide-${runId}` } },
    });
    expect(vnVisiblePages.docs).toHaveLength(1);
    expect(vnVisiblePages.docs[0]?.id).toBe(vnPage.id);

    // Vietnam Editor cannot create a page assigned to Japan
    await expect(
      payload.create({
        collection: 'pages',
        overrideAccess: false,
        user: vnEditor,
        data: {
          title: 'Unauthorized Japan Page',
          slug: `unauth-jp-${runId}`,
          tenant: jpTenantId,
          reviewStatus: 'draft',
          _status: 'draft',
          published: false,
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Vietnam Editor cannot update or delete Japan page
    await expect(
      payload.update({
        collection: 'pages',
        id: jpPage.id,
        overrideAccess: false,
        user: vnEditor,
        data: { title: 'Tampered' },
      }),
    ).rejects.toThrow(/not allowed/i);

    await expect(
      payload.delete({
        collection: 'pages',
        id: jpPage.id,
        overrideAccess: false,
        user: vnEditor,
      }),
    ).rejects.toThrow(/not allowed/i);

    // Version queries are also tenant-isolated
    const vnVersions = await payload.findVersions({
      collection: 'pages',
      overrideAccess: false,
      user: vnEditor,
      where: {
        parent: { in: [vnPage.id, jpPage.id] },
      },
    });
    expect(vnVersions.docs.length).toBeGreaterThanOrEqual(1);
    for (const v of vnVersions.docs) {
      expect(v.parent).toBe(vnPage.id);
    }

    // Country user cannot create or modify tenants
    await expect(
      payload.create({
        collection: 'tenants',
        overrideAccess: false,
        user: vnEditor,
        data: {
          name: 'Rogue Country',
          slug: `rogue-${runId}`,
          countryCode: 'XX',
          region: 'asia',
          isGlobal: false,
          defaultLocale: 'en',
          enabledLocales: ['en'],
        },
      }),
    ).rejects.toThrow(/not allowed/i);
  });

  it('gives each tenant isolated singleton site-settings and navigation (isGlobal: true) without collisions', async () => {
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

    const vnSettings = await payload.create({
      collection: 'site-settings',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        siteTitle: 'ONE Vietnam Portal',
        tagline: 'Ho Chi Minh & Hai Phong Maritime Services',
        supportEmail: 'vn.cs@one-poc.example',
      },
    });
    createdSettingsIds.push(vnSettings.id);

    const jpSettings = await payload.create({
      collection: 'site-settings',
      overrideAccess: false,
      user: jpEditor,
      data: {
        tenant: jpTenantId,
        siteTitle: 'ONE Japan Portal',
        tagline: 'Tokyo, Yokohama & Kobe Maritime Services',
        supportEmail: 'jp.cs@one-poc.example',
      },
    });
    createdSettingsIds.push(jpSettings.id);

    expect(vnSettings.id).not.toBe(jpSettings.id);

    // Singleton uniqueness: second site-settings for Vietnam must fail
    await expect(
      payload.create({
        collection: 'site-settings',
        overrideAccess: false,
        user: vnEditor,
        data: {
          tenant: vnTenantId,
          siteTitle: 'Duplicate Vietnam Settings',
        },
      }),
    ).rejects.toThrow(/invalid/i);

    // Vietnam Editor only sees Vietnam site-settings
    const vnSettingsList = await payload.find({
      collection: 'site-settings',
      overrideAccess: false,
      user: vnEditor,
    });
    expect(vnSettingsList.docs).toHaveLength(1);
    expect(vnSettingsList.docs[0]?.id).toBe(vnSettings.id);

    // Vietnam Editor cannot update Japan site-settings
    await expect(
      payload.update({
        collection: 'site-settings',
        id: jpSettings.id,
        overrideAccess: false,
        user: vnEditor,
        data: { siteTitle: 'Hijacked' },
      }),
    ).rejects.toThrow(/not allowed/i);

    // Per-tenant singleton navigation
    const vnNav = await payload.create({
      collection: 'navigation',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        items: [{ label: 'VN Schedules', href: '/local-information/vn#schedules' }],
      },
    });
    createdNavIds.push(vnNav.id);

    const jpNav = await payload.create({
      collection: 'navigation',
      overrideAccess: false,
      user: jpEditor,
      data: {
        tenant: jpTenantId,
        items: [{ label: 'JP Schedules', href: '/local-information/jp#schedules' }],
      },
    });
    createdNavIds.push(jpNav.id);

    const jpNavList = await payload.find({
      collection: 'navigation',
      overrideAccess: false,
      user: jpEditor,
    });
    expect(jpNavList.docs).toHaveLength(1);
    expect(jpNavList.docs[0]?.id).toBe(jpNav.id);
    expect(vnNav.id).not.toBe(jpNav.id);
  });
});
