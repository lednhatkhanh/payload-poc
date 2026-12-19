import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMO_TENANT_SLUGS, DEMO_USER_EMAILS, seedDemoData } from '../../src/lib/seedDemoData.ts';
import config from '../../src/payload.config.ts';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
const mediaDir = path.resolve(dirname, '../../media');

const EXPECTED_REGIONS = [
  'africa',
  'asia',
  'europe',
  'latin-america',
  'middle-east',
  'north-america',
  'oceania',
] as const;

const EXPECTED_PAGE_BLOCK_TYPES = [
  'hero',
  'serviceGrid',
  'localOffices',
  'schedulesCutoffs',
  'localChargesTariffs',
  'advisoryBanner',
  'richContent',
] as const;

const EXPECTED_EMBEDDED_BLOCK_TYPES = [
  'advisoryBanner',
  'localOffices',
  'schedulesCutoffs',
  'localChargesTariffs',
] as const;

const EXPECTED_NEWS_CATEGORIES = [
  'advisory',
  'service-update',
  'press-release',
  'local-notice',
  'sustainability',
] as const;

const EXPECTED_REVIEW_STATUSES = ['draft', 'in_review', 'changes_requested', 'approved'] as const;

const EXPECTED_FORM_SLUGS = [
  'global-inquiry',
  'vn-bl-amendment',
  'jp-bl-amendment',
  'sg-local-feedback',
  'de-equipment-release',
] as const;

async function snapshotCounts(payload: Payload) {
  const [tenants, siteSettings, navigation, media, pages, news, forms, users] = await Promise.all([
    payload.count({ collection: 'tenants', overrideAccess: true }),
    payload.count({ collection: 'site-settings', overrideAccess: true }),
    payload.count({ collection: 'navigation', overrideAccess: true }),
    payload.count({ collection: 'media', overrideAccess: true }),
    payload.count({ collection: 'pages', overrideAccess: true }),
    payload.count({ collection: 'news', overrideAccess: true }),
    payload.count({ collection: 'forms', overrideAccess: true }),
    payload.count({ collection: 'users', overrideAccess: true }),
  ]);

  return {
    tenants: tenants.totalDocs,
    siteSettings: siteSettings.totalDocs,
    navigation: navigation.totalDocs,
    media: media.totalDocs,
    pages: pages.totalDocs,
    news: news.totalDocs,
    forms: forms.totalDocs,
    users: users.totalDocs,
  };
}

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

function collectEmbeddedBlockTypes(content: unknown): Set<string> {
  const found = new Set<string>();
  const root = (content as { root?: { children?: unknown[] } } | null | undefined)?.root;
  const children = Array.isArray(root?.children) ? root.children : [];

  for (const node of children) {
    if (!node || typeof node !== 'object') {
      continue;
    }
    const record = node as { type?: unknown; fields?: { blockType?: unknown } };
    if (record.type === 'block' && typeof record.fields?.blockType === 'string') {
      found.add(record.fields.blockType);
    }
  }

  return found;
}

describe('Stakeholder demo seed idempotency & coverage', () => {
  let payload: Payload;
  const prevRevalidationSecret = process.env.REVALIDATION_SECRET;
  const seededFilenames: string[] = [];

  beforeAll(async () => {
    process.env.REVALIDATION_SECRET = 'demo-seed-test-secret';
    payload = await getPayload({ config });
  });

  afterAll(async () => {
    if (prevRevalidationSecret === undefined) {
      delete process.env.REVALIDATION_SECRET;
    } else {
      process.env.REVALIDATION_SECRET = prevRevalidationSecret;
    }

    const mediaRecords = await payload
      .find({ collection: 'media', limit: 100, depth: 0, overrideAccess: true })
      .catch(() => null);
    if (mediaRecords) {
      for (const item of mediaRecords.docs) {
        if (item.filename) {
          seededFilenames.push(item.filename);
        }
        if (item.sizes) {
          for (const size of Object.values(item.sizes)) {
            if (size?.filename) {
              seededFilenames.push(size.filename);
            }
          }
        }
      }
    }

    // Delete seeded documents in reverse dependency order so shared Testcontainers Postgres
    // stays clean (in particular preventing Drizzle push prompts if `media.int.test.ts` adds/removes
    // GCS `prefix`/`_objectkey` columns in the same Vitest run).
    const collectionsToClear = [
      'forms',
      'news',
      'pages',
      'navigation',
      'site-settings',
      'media',
      'users',
    ] as const;

    for (const collection of collectionsToClear) {
      const records = await payload
        .find({ collection, limit: 200, depth: 0, overrideAccess: true })
        .catch(() => null);
      if (!records) {
        continue;
      }
      for (const doc of records.docs) {
        await payload
          .delete({ collection, id: doc.id, overrideAccess: true })
          .catch(() => undefined);
      }
    }

    for (const file of new Set(seededFilenames)) {
      await fs.unlink(path.join(mediaDir, file)).catch(() => undefined);
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('seeds complete multi-region, multilingual demo data idempotently without revalidation calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('ok'));

    try {
      const firstRun = await seedDemoData(payload);
      expect(firstRun.tenants.total).toBe(27);
      expect(firstRun.tenants.created).toBe(27);
      expect(firstRun.siteSettings.created).toBe(DEMO_TENANT_SLUGS.length);
      expect(firstRun.navigation.created).toBe(DEMO_TENANT_SLUGS.length);
      expect(firstRun.media.created).toBe(6);
      expect(firstRun.pages.created).toBe(16);
      expect(firstRun.news.created).toBe(15);
      expect(firstRun.forms.created).toBe(EXPECTED_FORM_SLUGS.length);
      expect(firstRun.users.created).toBe(DEMO_USER_EMAILS.length);

      const revalidateCallsAfterFirstRun = fetchSpy.mock.calls.filter(([input]) =>
        getRequestUrl(input).includes('/api/revalidate'),
      );
      expect(revalidateCallsAfterFirstRun).toHaveLength(0);

      const firstCounts = await snapshotCounts(payload);
      expect(firstCounts).toEqual({
        tenants: 27,
        siteSettings: 10,
        navigation: 10,
        media: 6,
        pages: 16,
        news: 15,
        forms: 5,
        users: 6,
      });

      // Second run must be completely idempotent with zero new records
      const secondRun = await seedDemoData(payload);
      expect(secondRun.tenants.created).toBe(0);
      expect(secondRun.siteSettings.created).toBe(0);
      expect(secondRun.navigation.created).toBe(0);
      expect(secondRun.media.created).toBe(0);
      expect(secondRun.pages.created).toBe(0);
      expect(secondRun.news.created).toBe(0);
      expect(secondRun.forms.created).toBe(0);
      expect(secondRun.users.created).toBe(0);

      const revalidateCallsAfterSecondRun = fetchSpy.mock.calls.filter(([input]) =>
        getRequestUrl(input).includes('/api/revalidate'),
      );
      expect(revalidateCallsAfterSecondRun).toHaveLength(0);

      const secondCounts = await snapshotCounts(payload);
      expect(secondCounts).toEqual(firstCounts);
    } finally {
      fetchSpy.mockRestore();
    }

    // Verify all 7 shipping regions are represented by seeded pages and news
    const [tenantsRes, pagesRes, newsRes, mediaRes, formsRes, usersRes] = await Promise.all([
      payload.find({ collection: 'tenants', limit: 100, overrideAccess: true }),
      payload.find({
        collection: 'pages',
        limit: 100,
        depth: 0,
        locale: 'en',
        overrideAccess: true,
      }),
      payload.find({
        collection: 'news',
        limit: 100,
        depth: 0,
        locale: 'en',
        overrideAccess: true,
      }),
      payload.find({ collection: 'media', limit: 100, depth: 0, overrideAccess: true }),
      payload.find({ collection: 'forms', limit: 100, depth: 0, overrideAccess: true }),
      payload.find({ collection: 'users', limit: 100, depth: 0, overrideAccess: true }),
    ]);

    for (const item of mediaRes.docs) {
      if (item.filename) {
        seededFilenames.push(item.filename);
      }
      if (item.sizes) {
        for (const size of Object.values(item.sizes)) {
          if (size?.filename) {
            seededFilenames.push(size.filename);
          }
        }
      }
    }

    const regionByTenantId = new Map<number, string>();
    for (const tenant of tenantsRes.docs) {
      if (tenant.region) {
        regionByTenantId.set(tenant.id, tenant.region);
      }
    }

    const pageRegions = new Set<string>();
    const pageBlockTypes = new Set<string>();
    const embeddedBlockTypes = new Set<string>();
    const pageReviewStatuses = new Set<string>();

    for (const page of pagesRes.docs) {
      const tenantId = typeof page.tenant === 'number' ? page.tenant : page.tenant?.id;
      const region = tenantId !== undefined ? regionByTenantId.get(tenantId) : undefined;
      if (region) {
        pageRegions.add(region);
      }
      pageReviewStatuses.add(page.reviewStatus);
      for (const block of page.layout ?? []) {
        pageBlockTypes.add(block.blockType);
      }
      for (const embeddedType of collectEmbeddedBlockTypes(page.content)) {
        embeddedBlockTypes.add(embeddedType);
      }
    }

    for (const region of EXPECTED_REGIONS) {
      expect(pageRegions.has(region)).toBe(true);
    }
    for (const blockType of EXPECTED_PAGE_BLOCK_TYPES) {
      expect(pageBlockTypes.has(blockType)).toBe(true);
    }
    for (const embeddedType of EXPECTED_EMBEDDED_BLOCK_TYPES) {
      expect(embeddedBlockTypes.has(embeddedType)).toBe(true);
    }
    for (const status of EXPECTED_REVIEW_STATUSES) {
      expect(pageReviewStatuses.has(status)).toBe(true);
    }

    const publishedPages = pagesRes.docs.filter(
      (page) => page.reviewStatus === 'approved' && page._status === 'published' && page.published,
    );
    expect(publishedPages.length).toBeGreaterThanOrEqual(10);

    const newsRegions = new Set<string>();
    const newsCategories = new Set<string>();
    const newsReviewStatuses = new Set<string>();
    for (const article of newsRes.docs) {
      const tenantId = typeof article.tenant === 'number' ? article.tenant : article.tenant?.id;
      const region = tenantId !== undefined ? regionByTenantId.get(tenantId) : undefined;
      if (region) {
        newsRegions.add(region);
      }
      newsCategories.add(article.category);
      newsReviewStatuses.add(article.reviewStatus);
    }

    for (const region of EXPECTED_REGIONS) {
      expect(newsRegions.has(region)).toBe(true);
    }
    for (const category of EXPECTED_NEWS_CATEGORIES) {
      expect(newsCategories.has(category)).toBe(true);
    }
    for (const status of EXPECTED_REVIEW_STATUSES) {
      expect(newsReviewStatuses.has(status)).toBe(true);
    }

    const mediaWithFocalPoints = mediaRes.docs.filter(
      (item) => typeof item.focalX === 'number' && typeof item.focalY === 'number',
    );
    expect(mediaWithFocalPoints.length).toBe(6);

    const formSlugs = new Set(formsRes.docs.map((form) => form.slug));
    for (const slug of EXPECTED_FORM_SLUGS) {
      expect(formSlugs.has(slug)).toBe(true);
    }

    // Verify multilingual content + intentional English fallback
    const servicesJa = await payload.find({
      collection: 'pages',
      locale: 'ja',
      fallbackLocale: 'en',
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'services' } },
    });
    const servicesEn = await payload.find({
      collection: 'pages',
      locale: 'en',
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'services' } },
    });
    expect(servicesJa.docs[0]?.title).not.toBe(servicesEn.docs[0]?.title);
    expect(servicesJa.docs[0]?.summary).toBe(servicesEn.docs[0]?.summary);

    const fp2NewsVi = await payload.find({
      collection: 'news',
      locale: 'vi',
      fallbackLocale: 'en',
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'global-fp2-schedule-enhancement' } },
    });
    const fp2NewsEn = await payload.find({
      collection: 'news',
      locale: 'en',
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'global-fp2-schedule-enhancement' } },
    });
    expect(fp2NewsVi.docs[0]?.title).not.toBe(fp2NewsEn.docs[0]?.title);
    expect(fp2NewsVi.docs[0]?.summary).toBe(fp2NewsEn.docs[0]?.summary);

    // Verify demo user roles & tenant isolation
    const userByEmail = new Map(usersRes.docs.map((user) => [user.email, user]));
    expect(userByEmail.get('global-admin@one-poc.example')?.globalRoles).toContain('global-admin');
    expect(userByEmail.get('global-reviewer@one-poc.example')?.globalRoles).toContain(
      'global-reviewer',
    );
    expect(userByEmail.get('vn-admin@one-poc.example')?.tenants?.[0]?.roles).toContain(
      'country-admin',
    );
    expect(userByEmail.get('vn-editor@one-poc.example')?.tenants?.[0]?.roles).toContain('editor');
    expect(userByEmail.get('jp-admin@one-poc.example')?.tenants?.[0]?.roles).toContain(
      'country-admin',
    );
    expect(userByEmail.get('jp-editor@one-poc.example')?.tenants?.[0]?.roles).toContain('editor');

    const vnEditor = userByEmail.get('vn-editor@one-poc.example');
    const vnEditorPages = await payload.find({
      collection: 'pages',
      limit: 100,
      overrideAccess: false,
      user: vnEditor,
    });
    expect(vnEditorPages.totalDocs).toBe(3);

    const globalAdmin = userByEmail.get('global-admin@one-poc.example');
    const globalAdminPages = await payload.find({
      collection: 'pages',
      limit: 100,
      overrideAccess: false,
      user: globalAdmin,
    });
    expect(globalAdminPages.totalDocs).toBe(16);
  });
});
