import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Media } from '../../../../packages/payload-types/src/payload-types.ts';
import { shippingEmbeddedBlocks, shippingPageBlocks } from '../../src/blocks/index.ts';
import { NEWS_CATEGORIES } from '../../src/collections/News.ts';
import { SHIPPING_REGION_OPTIONS } from '../../src/collections/Tenants.ts';
import { CANONICAL_TENANTS } from '../../src/constants/tenants.ts';
import { extractRelationId } from '../../src/lib/relations.ts';
import {
  DEMO_MEDIA_FILENAMES,
  DEMO_TENANT_SLUGS,
  DEMO_USER_EMAILS,
  type SeedDemoSummary,
  seedDemoData,
} from '../../src/lib/seedDemoData.ts';
import config from '../../src/payload.config.ts';
import { REVIEW_STATUS_OPTIONS } from '../../src/workflows/editorialReview.ts';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
const mediaDir = path.resolve(dirname, '../../media');

const EXPECTED_REGIONS = SHIPPING_REGION_OPTIONS.map((option) => option.value);
const EXPECTED_PAGE_BLOCK_TYPES = shippingPageBlocks.map((block) => block.slug);
const EXPECTED_EMBEDDED_BLOCK_TYPES = shippingEmbeddedBlocks.map((block) => block.slug);
const EXPECTED_NEWS_CATEGORIES = NEWS_CATEGORIES.map((category) => category.value);
const EXPECTED_REVIEW_STATUSES = REVIEW_STATUS_OPTIONS.map((status) => status.value);

const EXPECTED_FORM_SLUGS = [
  'global-inquiry',
  'vn-bl-amendment',
  'jp-bl-amendment',
  'sg-local-feedback',
  'de-equipment-release',
  'contact-our-sales-team',
  'us-bl-amendment',
  'us-customer-inquiry',
] as const;

const EXPECTED_VN_PAGE_SLUGS = ['home', 'terminal-guide', 'tet-holiday-cutoffs-2027'] as const;

const CLEANUP_COLLECTIONS = [
  'forms',
  'news',
  'pages',
  'navigation',
  'site-settings',
  'media',
  'users',
] as const;

type CleanupCollection = (typeof CLEANUP_COLLECTIONS)[number];

type CollectionCounts = {
  tenants: number;
  siteSettings: number;
  navigation: number;
  media: number;
  pages: number;
  news: number;
  forms: number;
  users: number;
};

async function snapshotCounts(payload: Payload): Promise<CollectionCounts> {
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

async function collectCollectionIds(
  payload: Payload,
  collection: CleanupCollection,
): Promise<Array<number | string>> {
  const ids: Array<number | string> = [];
  let page = 1;

  while (true) {
    const result = await payload.find({
      collection,
      depth: 0,
      limit: 200,
      page,
      overrideAccess: true,
    });
    for (const doc of result.docs) {
      ids.push(doc.id);
    }
    if (!result.hasNextPage) {
      break;
    }
    page += 1;
  }

  return ids;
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

function getRevalidationCalls(calls: readonly [RequestInfo | URL, RequestInit?][]): number {
  return calls.filter(([input]) => getRequestUrl(input).includes('/api/revalidate')).length;
}

function collectMediaFilenames(docs: readonly Media[]): string[] {
  const names: string[] = [];

  for (const item of docs) {
    if (item.filename) {
      names.push(item.filename);
    }
    if (item.sizes) {
      for (const size of Object.values(item.sizes)) {
        if (size?.filename) {
          names.push(size.filename);
        }
      }
    }
  }

  return names;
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
  const preExistingIds = new Map<CleanupCollection, Set<string>>();

  let firstRun: SeedDemoSummary;
  let secondRun: SeedDemoSummary;
  let firstCounts: CollectionCounts;
  let secondCounts: CollectionCounts;
  let firstRunRevalidateCount = 0;
  let secondRunRevalidateCount = 0;

  let demoTenantIds: number[] = [];
  let vnTenantId: number | undefined;
  const regionByTenantId = new Map<string, string>();

  beforeAll(async () => {
    process.env.REVALIDATION_SECRET = 'demo-seed-test-secret';
    payload = await getPayload({ config });

    for (const collection of CLEANUP_COLLECTIONS) {
      const ids = await collectCollectionIds(payload, collection);
      preExistingIds.set(collection, new Set(ids.map((id) => String(id))));
    }

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('ok'));
    try {
      firstRun = await seedDemoData(payload);
      firstRunRevalidateCount = getRevalidationCalls(fetchSpy.mock.calls);
      firstCounts = await snapshotCounts(payload);

      fetchSpy.mockClear();
      secondRun = await seedDemoData(payload);
      secondRunRevalidateCount = getRevalidationCalls(fetchSpy.mock.calls);
      secondCounts = await snapshotCounts(payload);
    } finally {
      fetchSpy.mockRestore();
    }

    const tenantsRes = await payload.find({
      collection: 'tenants',
      limit: 200,
      depth: 0,
      overrideAccess: true,
    });

    const demoSlugSet = new Set<string>(DEMO_TENANT_SLUGS);
    demoTenantIds = [];
    regionByTenantId.clear();

    for (const tenant of tenantsRes.docs) {
      if (tenant.region) {
        regionByTenantId.set(String(tenant.id), tenant.region);
      }
      if (demoSlugSet.has(tenant.slug)) {
        demoTenantIds.push(tenant.id);
      }
      if (tenant.slug === 'vn') {
        vnTenantId = tenant.id;
      }
    }
  });

  afterAll(async () => {
    if (prevRevalidationSecret === undefined) {
      delete process.env.REVALIDATION_SECRET;
    } else {
      process.env.REVALIDATION_SECRET = prevRevalidationSecret;
    }

    // Delete only documents created during this test run (reverse dependency order) so
    // pre-existing rows from earlier suites stay intact and shared Testcontainers Postgres
    // avoids Drizzle push prompts on media columns toggled by `media.int.test.ts`.
    const createdMediaIds = new Set<string>();
    const preExistingMedia = preExistingIds.get('media') ?? new Set<string>();
    const currentMedia = await payload
      .find({ collection: 'media', limit: 200, depth: 0, overrideAccess: true })
      .catch(() => null);

    const createdMediaDocs = (currentMedia?.docs ?? []).filter(
      (doc) => !preExistingMedia.has(String(doc.id)),
    );
    for (const doc of createdMediaDocs) {
      createdMediaIds.add(String(doc.id));
    }
    const createdMediaFilenames = collectMediaFilenames(createdMediaDocs);

    for (const collection of CLEANUP_COLLECTIONS) {
      const existingSet = preExistingIds.get(collection) ?? new Set<string>();
      const ids = await collectCollectionIds(payload, collection).catch(() => []);
      for (const id of ids) {
        if (existingSet.has(String(id))) {
          continue;
        }
        await payload.delete({ collection, id, overrideAccess: true }).catch(() => undefined);
      }
    }

    for (const file of new Set(createdMediaFilenames)) {
      await fs.unlink(path.join(mediaDir, file)).catch(() => undefined);
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('seeds expected demo counts idempotently with zero revalidation calls', () => {
    expect(firstRun.tenants.total).toBe(CANONICAL_TENANTS.length);
    expect(firstRun.tenants.created + firstRun.tenants.existing).toBe(CANONICAL_TENANTS.length);
    expect(firstRun.siteSettings.created + firstRun.siteSettings.existing).toBe(
      DEMO_TENANT_SLUGS.length,
    );
    expect(firstRun.navigation.created + firstRun.navigation.existing).toBe(
      DEMO_TENANT_SLUGS.length,
    );
    expect(firstRun.media.created + firstRun.media.existing).toBe(DEMO_MEDIA_FILENAMES.length);
    expect(firstRun.pages.created + firstRun.pages.existing).toBe(16);
    expect(firstRun.news.created + firstRun.news.existing).toBe(15);
    expect(firstRun.forms.created + firstRun.forms.existing).toBe(EXPECTED_FORM_SLUGS.length);
    expect(firstRun.users.created + firstRun.users.existing).toBe(DEMO_USER_EMAILS.length);

    expect(firstRunRevalidateCount).toBe(0);

    // Second run must be completely idempotent with zero new records or count deltas
    expect(secondRun.tenants.created).toBe(0);
    expect(secondRun.siteSettings.created).toBe(0);
    expect(secondRun.navigation.created).toBe(0);
    expect(secondRun.media.created).toBe(0);
    expect(secondRun.pages.created).toBe(0);
    expect(secondRun.news.created).toBe(0);
    expect(secondRun.forms.created).toBe(0);
    expect(secondRun.users.created).toBe(0);

    expect(secondRunRevalidateCount).toBe(0);
    expect(secondCounts).toEqual(firstCounts);
  });

  it('covers all shipping regions, page blocks, embedded Lexical blocks, and editorial states', async () => {
    const pagesRes = await payload.find({
      collection: 'pages',
      limit: 100,
      depth: 0,
      locale: 'en',
      overrideAccess: true,
      where: { tenant: { in: demoTenantIds } },
    });

    const pageRegions = new Set<string>();
    const pageBlockTypes = new Set<string>();
    const embeddedBlockTypes = new Set<string>();
    const pageReviewStatuses = new Set<string>();

    for (const page of pagesRes.docs) {
      const tenantId = extractRelationId(page.tenant);
      const region = tenantId !== null ? regionByTenantId.get(String(tenantId)) : undefined;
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
  });

  it('covers all news categories, shipping regions, and editorial states', async () => {
    const newsRes = await payload.find({
      collection: 'news',
      limit: 100,
      depth: 0,
      locale: 'en',
      overrideAccess: true,
      where: { tenant: { in: demoTenantIds } },
    });

    const newsRegions = new Set<string>();
    const newsCategories = new Set<string>();
    const newsReviewStatuses = new Set<string>();

    for (const article of newsRes.docs) {
      const tenantId = extractRelationId(article.tenant);
      const region = tenantId !== null ? regionByTenantId.get(String(tenantId)) : undefined;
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
  });

  it('seeds demo media with focal points and tenant-scoped localized forms', async () => {
    const [mediaRes, formsRes] = await Promise.all([
      payload.find({
        collection: 'media',
        limit: 100,
        depth: 0,
        overrideAccess: true,
        where: { tenant: { in: demoTenantIds } },
      }),
      payload.find({
        collection: 'forms',
        limit: 100,
        depth: 0,
        overrideAccess: true,
        where: { tenant: { in: demoTenantIds } },
      }),
    ]);

    const demoMediaDocs = mediaRes.docs.filter((item) => {
      if (!item.filename) {
        return false;
      }
      return DEMO_MEDIA_FILENAMES.some((expected) => {
        const stem = expected.replace(/\.[^.]+$/, '');
        return item.filename === expected || item.filename?.startsWith(`${stem}-`);
      });
    });

    expect(demoMediaDocs).toHaveLength(DEMO_MEDIA_FILENAMES.length);
    for (const item of demoMediaDocs) {
      expect(typeof item.focalX).toBe('number');
      expect(typeof item.focalY).toBe('number');
    }

    const formSlugs = new Set(formsRes.docs.map((form) => form.slug));
    for (const slug of EXPECTED_FORM_SLUGS) {
      expect(formSlugs.has(slug)).toBe(true);
    }
  });

  it('provides multilingual content with intentional English fallback', async () => {
    const [servicesJa, servicesEn, fp2NewsVi, fp2NewsEn] = await Promise.all([
      payload.find({
        collection: 'pages',
        locale: 'ja',
        fallbackLocale: 'en',
        limit: 1,
        overrideAccess: true,
        where: {
          and: [{ slug: { equals: 'services' } }, { tenant: { in: demoTenantIds } }],
        },
      }),
      payload.find({
        collection: 'pages',
        locale: 'en',
        limit: 1,
        overrideAccess: true,
        where: {
          and: [{ slug: { equals: 'services' } }, { tenant: { in: demoTenantIds } }],
        },
      }),
      payload.find({
        collection: 'news',
        locale: 'vi',
        fallbackLocale: 'en',
        limit: 1,
        overrideAccess: true,
        where: {
          and: [
            { slug: { equals: 'global-fp2-schedule-enhancement' } },
            { tenant: { in: demoTenantIds } },
          ],
        },
      }),
      payload.find({
        collection: 'news',
        locale: 'en',
        limit: 1,
        overrideAccess: true,
        where: {
          and: [
            { slug: { equals: 'global-fp2-schedule-enhancement' } },
            { tenant: { in: demoTenantIds } },
          ],
        },
      }),
    ]);

    expect(servicesJa.docs[0]?.title).not.toBe(servicesEn.docs[0]?.title);
    expect(servicesJa.docs[0]?.summary).toBe(servicesEn.docs[0]?.summary);
    expect(fp2NewsVi.docs[0]?.title).not.toBe(fp2NewsEn.docs[0]?.title);
    expect(fp2NewsVi.docs[0]?.summary).toBe(fp2NewsEn.docs[0]?.summary);
  });

  it('enforces demo user roles and tenant isolation on seeded pages', async () => {
    const usersRes = await payload.find({
      collection: 'users',
      limit: 100,
      depth: 0,
      overrideAccess: true,
      where: { email: { in: [...DEMO_USER_EMAILS] } },
    });

    const userByEmail = new Map(usersRes.docs.map((user) => [user.email, user]));
    expect(userByEmail.get('global-admin@one-poc.example')?.globalRoles).toContain('global-admin');
    expect(userByEmail.get('global-editor@one-poc.example')?.globalRoles).toContain(
      'global-editor',
    );
    expect(userByEmail.get('global-reviewer@one-poc.example')?.globalRoles).toContain(
      'global-reviewer',
    );
    expect(userByEmail.get('global-translator@one-poc.example')?.globalRoles).toContain(
      'global-translator',
    );
    expect(userByEmail.get('global-translator@one-poc.example')?.allowedLocales).toEqual(
      expect.arrayContaining(['vi', 'ja']),
    );
    expect(userByEmail.get('vn-reviewer@one-poc.example')?.tenants?.[0]?.roles).toContain(
      'reviewer',
    );
    expect(userByEmail.get('vn-editor@one-poc.example')?.tenants?.[0]?.roles).toContain('editor');
    expect(userByEmail.get('vn-translator@one-poc.example')?.tenants?.[0]?.roles).toContain(
      'translator',
    );
    expect(userByEmail.get('vn-translator@one-poc.example')?.allowedLocales).toEqual(['vi']);
    expect(userByEmail.get('jp-reviewer@one-poc.example')?.tenants?.[0]?.roles).toContain(
      'reviewer',
    );
    expect(userByEmail.get('jp-editor@one-poc.example')?.tenants?.[0]?.roles).toContain('editor');
    expect(userByEmail.get('jp-translator@one-poc.example')?.tenants?.[0]?.roles).toContain(
      'translator',
    );
    expect(userByEmail.get('jp-translator@one-poc.example')?.allowedLocales).toEqual(['ja']);

    const vnEditor = userByEmail.get('vn-editor@one-poc.example');
    const vnEditorPages = await payload.find({
      collection: 'pages',
      limit: 100,
      depth: 0,
      overrideAccess: false,
      user: vnEditor,
      where: { tenant: { in: demoTenantIds } },
    });
    expect(vnEditorPages.totalDocs).toBe(EXPECTED_VN_PAGE_SLUGS.length);
    for (const page of vnEditorPages.docs) {
      expect(extractRelationId(page.tenant)).toBe(vnTenantId);
    }
    const vnSlugs = new Set(vnEditorPages.docs.map((page) => page.slug));
    for (const slug of EXPECTED_VN_PAGE_SLUGS) {
      expect(vnSlugs.has(slug)).toBe(true);
    }

    const globalAdmin = userByEmail.get('global-admin@one-poc.example');
    const globalAdminPages = await payload.find({
      collection: 'pages',
      limit: 100,
      depth: 0,
      overrideAccess: false,
      user: globalAdmin,
      where: { tenant: { in: demoTenantIds } },
    });
    expect(globalAdminPages.totalDocs).toBe(16);
  });
});
