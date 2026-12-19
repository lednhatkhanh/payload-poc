import { schedulePublishHandler } from '@payloadcms/ui/utilities/schedulePublishHandler';
import type { Payload, PayloadRequest } from 'payload';
import { createLocalReq, getPayload } from 'payload';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';
import {
  type EditorialNotificationPayload,
  setEditorialNotificationHandler,
} from '../../src/workflows/editorialReview.ts';

describe('Free/OSS editorial review workflow & scheduled publishing', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);

  let vnTenantId: number;
  let jpTenantId: number;

  let globalAdminId: number;
  let globalReviewerId: number;
  let vnAdminId: number;
  let vnReviewerId: number;
  let vnEditorId: number;
  let jpAdminId: number;

  const createdPageIds: number[] = [];
  const createdNewsIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam Workflow ${runId}`,
        slug: `vn-wf-${runId}`,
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
        name: `Japan Workflow ${runId}`,
        slug: `jp-wf-${runId}`,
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
        email: `wf-global-admin-${runId}@example.com`,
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
        email: `wf-global-reviewer-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Global Reviewer',
        globalRoles: ['global-reviewer'],
      },
    });
    globalReviewerId = globalReviewer.id;

    const vnAdmin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `wf-vn-admin-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'VN Country Admin',
        tenants: [{ tenant: vnTenantId, roles: ['country-admin'] }],
      },
    });
    vnAdminId = vnAdmin.id;

    const vnReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `wf-vn-reviewer-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'VN Reviewer',
        tenants: [{ tenant: vnTenantId, roles: ['reviewer'] }],
      },
    });
    vnReviewerId = vnReviewer.id;

    const vnEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `wf-vn-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'VN Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });
    vnEditorId = vnEditor.id;

    const jpAdmin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `wf-jp-admin-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'JP Country Admin',
        tenants: [{ tenant: jpTenantId, roles: ['country-admin'] }],
      },
    });
    jpAdminId = jpAdmin.id;
  });

  afterEach(() => {
    setEditorialNotificationHandler(null);
  });

  afterAll(async () => {
    await payload
      .delete({
        collection: 'payload-jobs',
        overrideAccess: true,
        where: { id: { exists: true } },
      })
      .catch(() => undefined);

    for (const id of createdPageIds) {
      await payload
        .delete({ collection: 'pages', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdNewsIds) {
      await payload.delete({ collection: 'news', id, overrideAccess: true }).catch(() => undefined);
    }
    for (const id of [
      globalAdminId,
      globalReviewerId,
      vnAdminId,
      vnReviewerId,
      vnEditorId,
      jpAdminId,
    ]) {
      if (id) {
        await payload
          .delete({ collection: 'users', id, overrideAccess: true })
          .catch(() => undefined);
      }
    }
    for (const id of [vnTenantId, jpTenantId]) {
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

  async function getUser(id: number) {
    const user = await payload.findByID({
      collection: 'users',
      id,
      overrideAccess: true,
    });
    return { ...user, collection: 'users' as const };
  }

  it('enforces full draft -> in_review -> changes_requested -> in_review -> approved + published lifecycle on pages with version history and stamps', async () => {
    const vnEditor = await getUser(vnEditorId);
    const vnReviewer = await getUser(vnReviewerId);

    const draft = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `wf-page-${runId}`,
        title: 'Vietnam Draft Operations',
      },
    });
    createdPageIds.push(draft.id);

    expect(draft._status).toBe('draft');
    expect(draft.published).toBe(false);
    expect(draft.reviewStatus).toBe('draft');

    // Public cannot see unpublished draft
    const publicHidden = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: { id: { equals: draft.id } },
    });
    expect(publicHidden.docs).toHaveLength(0);

    // Editor submits draft -> in_review
    const submitted = await payload.update({
      collection: 'pages',
      id: draft.id,
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        reviewStatus: 'in_review',
      },
    });
    expect(submitted.reviewStatus).toBe('in_review');
    expect(submitted._status).toBe('draft');
    expect(submitted.published).toBe(false);

    // Reviewer requests changes with notes
    const changesRequested = await payload.update({
      collection: 'pages',
      id: draft.id,
      overrideAccess: false,
      user: vnReviewer,
      draft: true,
      data: {
        reviewStatus: 'changes_requested',
        reviewNotes: 'Add Haiphong terminal cut-off hours.',
      },
    });
    expect(changesRequested.reviewStatus).toBe('changes_requested');
    expect(changesRequested.reviewNotes).toBe('Add Haiphong terminal cut-off hours.');
    expect(changesRequested.reviewedBy).toMatchObject({ id: vnReviewerId });
    expect(typeof changesRequested.reviewedAt).toBe('string');

    // Editor resubmits changes_requested -> in_review
    const resubmitted = await payload.update({
      collection: 'pages',
      id: draft.id,
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        title: 'Vietnam Draft Operations (Updated)',
        reviewStatus: 'in_review',
      },
    });
    expect(resubmitted.reviewStatus).toBe('in_review');

    // Reviewer approves & publishes
    const approved = await payload.update({
      collection: 'pages',
      id: draft.id,
      overrideAccess: false,
      user: vnReviewer,
      data: {
        reviewStatus: 'approved',
        reviewNotes: 'Verified and approved for publication.',
        _status: 'published',
      },
    });
    expect(approved.reviewStatus).toBe('approved');
    expect(approved._status).toBe('published');
    expect(approved.published).toBe(true);
    expect(approved.reviewedBy).toMatchObject({ id: vnReviewerId });
    expect(typeof approved.reviewedAt).toBe('string');

    // Public can now read the published document
    const publicVisible = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: { id: { equals: draft.id } },
    });
    expect(publicVisible.docs).toHaveLength(1);
    expect(publicVisible.docs[0]?.title).toBe('Vietnam Draft Operations (Updated)');

    // Multiple versions persisted
    const versions = await payload.findVersions({
      collection: 'pages',
      overrideAccess: true,
      where: { parent: { equals: draft.id } },
    });
    expect(versions.totalDocs).toBeGreaterThanOrEqual(4);
  });

  it('blocks Country Editors from publishing, approving, requesting changes, or scheduling publish on pages and news', async () => {
    const vnEditor = await getUser(vnEditorId);

    // Blocked on create with _status: 'published'
    await expect(
      payload.create({
        collection: 'pages',
        overrideAccess: false,
        user: vnEditor,
        data: {
          tenant: vnTenantId,
          slug: `blocked-pub-${runId}`,
          title: 'Forbidden Publish',
          reviewStatus: 'draft',
          _status: 'published',
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Blocked on create with published: true even if overrideAccess: true (hook guard)
    await expect(
      payload.create({
        collection: 'news',
        overrideAccess: true,
        user: vnEditor,
        data: {
          tenant: vnTenantId,
          slug: `blocked-news-hook-${runId}`,
          title: 'Forbidden News Hook Publish',
          category: 'advisory',
          reviewStatus: 'draft',
          published: true,
        },
      }),
    ).rejects.toThrow(/forbidden|not allowed|cannot/i);

    // Create legitimate draft news item
    const draftNews = await payload.create({
      collection: 'news',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `editor-news-${runId}`,
        title: 'Editor News Draft',
        category: 'local-notice',
      },
    });
    createdNewsIds.push(draftNews.id);

    // Blocked from approving on update (overrideAccess: false)
    await expect(
      payload.update({
        collection: 'news',
        id: draftNews.id,
        overrideAccess: false,
        user: vnEditor,
        draft: true,
        data: {
          reviewStatus: 'approved',
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Blocked from approving on update (overrideAccess: true with user)
    await expect(
      payload.update({
        collection: 'news',
        id: draftNews.id,
        overrideAccess: true,
        user: vnEditor,
        draft: true,
        data: {
          reviewStatus: 'approved',
        },
      }),
    ).rejects.toThrow(/forbidden|not allowed|cannot/i);

    // Blocked from requesting changes
    await expect(
      payload.update({
        collection: 'news',
        id: draftNews.id,
        overrideAccess: true,
        user: vnEditor,
        draft: true,
        data: {
          reviewStatus: 'changes_requested',
        },
      }),
    ).rejects.toThrow(/forbidden|not allowed|cannot/i);

    // Blocked from setting _status: 'published'
    await expect(
      payload.update({
        collection: 'news',
        id: draftNews.id,
        overrideAccess: true,
        user: vnEditor,
        data: {
          _status: 'published',
        },
      }),
    ).rejects.toThrow(/forbidden|not allowed|cannot/i);

    // Blocked from scheduling publish via schedulePublishHandler
    const editorReq = await createLocalReq({ user: vnEditor }, payload);
    await expect(
      schedulePublishHandler({
        type: 'publish',
        date: new Date(Date.now() + 60_000),
        doc: { relationTo: 'news', value: String(draftNews.id) },
        importMap: payload.importMap,
        req: editorReq as PayloadRequest,
        cookies: new Map(),
        locale: { code: 'en', label: 'English' },
        permissions: {} as never,
        user: vnEditor,
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Blocked from directly queuing schedulePublish job with overrideAccess: false
    await expect(
      payload.jobs.queue({
        task: 'schedulePublish',
        overrideAccess: false,
        req: editorReq,
        waitUntil: new Date(Date.now() + 60_000),
        input: {
          type: 'publish',
          doc: { relationTo: 'news', value: draftNews.id },
          user: { relationTo: 'users', value: vnEditorId },
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);
  });

  it('enforces tenant boundaries for Country Admins while allowing Global Reviewers and Global Admins cross-tenant review', async () => {
    const vnEditor = await getUser(vnEditorId);
    const vnAdmin = await getUser(vnAdminId);
    const jpAdmin = await getUser(jpAdminId);
    const globalReviewer = await getUser(globalReviewerId);
    const globalAdmin = await getUser(globalAdminId);

    const vnNews = await payload.create({
      collection: 'news',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `cross-tenant-news-${runId}`,
        title: 'VN Advisory Pending Review',
        category: 'advisory',
        reviewStatus: 'in_review',
      },
    });
    createdNewsIds.push(vnNews.id);

    // JP Country Admin CANNOT approve VN news
    await expect(
      payload.update({
        collection: 'news',
        id: vnNews.id,
        overrideAccess: false,
        user: jpAdmin,
        data: {
          reviewStatus: 'approved',
          _status: 'published',
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Global Reviewer CAN request changes on VN news
    const reviewedByGlobal = await payload.update({
      collection: 'news',
      id: vnNews.id,
      overrideAccess: false,
      user: globalReviewer,
      draft: true,
      data: {
        reviewStatus: 'changes_requested',
        reviewNotes: 'Global compliance check: clarify surcharge effective date.',
      },
    });
    expect(reviewedByGlobal.reviewStatus).toBe('changes_requested');
    expect(reviewedByGlobal.reviewedBy).toMatchObject({ id: globalReviewerId });

    // VN Country Admin CAN approve & publish VN news
    const publishedByVnAdmin = await payload.update({
      collection: 'news',
      id: vnNews.id,
      overrideAccess: false,
      user: vnAdmin,
      data: {
        reviewStatus: 'approved',
        _status: 'published',
      },
    });
    expect(publishedByVnAdmin.reviewStatus).toBe('approved');
    expect(publishedByVnAdmin._status).toBe('published');
    expect(publishedByVnAdmin.published).toBe(true);
    expect(publishedByVnAdmin.reviewedBy).toMatchObject({ id: vnAdminId });

    // Global Admin CAN move published doc back to draft
    const unpublishedByGlobalAdmin = await payload.update({
      collection: 'news',
      id: vnNews.id,
      overrideAccess: false,
      user: globalAdmin,
      draft: true,
      data: {
        reviewStatus: 'draft',
        _status: 'draft',
      },
    });
    expect(unpublishedByGlobalAdmin._status).toBe('draft');
    expect(unpublishedByGlobalAdmin.published).toBe(false);
  });

  it('queues notifyEditorialReview jobs on status transitions (not routine draft saves) and executes them via stubbed transport', async () => {
    const dispatched: EditorialNotificationPayload[] = [];
    setEditorialNotificationHandler((notification) => {
      dispatched.push(notification);
    });

    const vnEditor = await getUser(vnEditorId);
    const vnAdmin = await getUser(vnAdminId);

    const beforeJobs = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      where: { taskSlug: { equals: 'notifyEditorialReview' } },
    });
    const initialCount = beforeJobs.totalDocs;

    // Creating a draft should NOT enqueue a notification job
    const page = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `notify-page-${runId}`,
        title: 'Notification Test Page',
      },
    });
    createdPageIds.push(page.id);

    // Updating title while staying in draft should NOT enqueue a notification job
    await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        title: 'Notification Test Page v2',
      },
    });

    const afterDraftEdits = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      where: { taskSlug: { equals: 'notifyEditorialReview' } },
    });
    expect(afterDraftEdits.totalDocs).toBe(initialCount);

    // Transition draft -> in_review queues 1 notification job
    await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        reviewStatus: 'in_review',
      },
    });

    // Transition in_review -> approved queues 1 more notification job
    await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnAdmin,
      data: {
        reviewStatus: 'approved',
        reviewNotes: 'Looks great!',
        _status: 'published',
      },
    });

    const queuedJobs = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      where: {
        and: [
          { taskSlug: { equals: 'notifyEditorialReview' } },
          { completedAt: { exists: false } },
        ],
      },
    });
    expect(queuedJobs.totalDocs).toBeGreaterThanOrEqual(2);

    // Run queued jobs through Payload Jobs Queue
    await payload.jobs.run({ limit: 100, silent: true });

    const pageEvents = dispatched.filter(
      (event) => event.collection === 'pages' && event.docId === String(page.id),
    );
    expect(pageEvents).toHaveLength(2);
    expect(pageEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          collection: 'pages',
          docId: String(page.id),
          fromStatus: 'draft',
          toStatus: 'in_review',
        }),
        expect.objectContaining({
          collection: 'pages',
          docId: String(page.id),
          fromStatus: 'in_review',
          toStatus: 'approved',
          reviewNotes: 'Looks great!',
        }),
      ]),
    );
  });

  it('publishes and unpublishes a scheduled document when schedulePublish jobs run', async () => {
    const vnAdmin = await getUser(vnAdminId);

    const scheduledPage = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: vnAdmin,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `scheduled-page-${runId}`,
        title: 'Scheduled Advisory Page',
        reviewStatus: 'in_review',
      },
    });
    createdPageIds.push(scheduledPage.id);

    // Schedule publish via schedulePublishHandler (with past waitUntil for immediate run)
    const adminReq = await createLocalReq({ user: vnAdmin }, payload);
    const scheduleResult = (await schedulePublishHandler({
      type: 'publish',
      date: new Date(Date.now() - 5_000),
      doc: { relationTo: 'pages', value: String(scheduledPage.id) },
      importMap: payload.importMap,
      req: adminReq as PayloadRequest,
      cookies: new Map(),
      locale: { code: 'en', label: 'English' },
      permissions: {} as never,
      user: vnAdmin,
    })) as { error?: string; message?: string };
    expect(scheduleResult.error).toBeUndefined();

    // Verify still draft before job runs
    const beforeRun = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: { id: { equals: scheduledPage.id } },
    });
    expect(beforeRun.docs).toHaveLength(0);

    // Run jobs queue -> publishes document and syncs published: true
    await payload.jobs.run({ limit: 100, silent: true });

    const afterPublish = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: { id: { equals: scheduledPage.id } },
    });
    expect(afterPublish.docs).toHaveLength(1);
    expect(afterPublish.docs[0]?._status).toBe('published');
    expect(afterPublish.docs[0]?.published).toBe(true);

    // Schedule unpublish via schedulePublishHandler
    const unpublishResult = (await schedulePublishHandler({
      type: 'unpublish',
      date: new Date(Date.now() - 5_000),
      doc: { relationTo: 'pages', value: String(scheduledPage.id) },
      importMap: payload.importMap,
      req: adminReq as PayloadRequest,
      cookies: new Map(),
      locale: { code: 'en', label: 'English' },
      permissions: {} as never,
      user: vnAdmin,
    })) as { error?: string; message?: string };
    expect(unpublishResult.error).toBeUndefined();

    await payload.jobs.run({ limit: 100, silent: true });

    const afterUnpublish = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: { id: { equals: scheduledPage.id } },
    });
    expect(afterUnpublish.docs).toHaveLength(0);
  });
});
