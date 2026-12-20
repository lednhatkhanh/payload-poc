// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { DEMO_USERS } from '../../env.ts';
import { expect, test } from '../../fixtures.ts';
import {
  cmsCreate,
  cmsDelete,
  cmsUpdate,
  getTenantIdBySlug,
  loginCmsApi,
} from '../../helpers/cms-api.ts';

test.describe('CMS Admin, 7-Role RBAC & Audit Logs', () => {
  test('rbac-four-eyes-editorial-workflow', async ({ loginToCmsAdmin, page, request, webUrl }) => {
    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const vnEditor = await loginCmsApi(request, DEMO_USERS.vnEditor);
    const vnReviewer = await loginCmsApi(request, DEMO_USERS.vnReviewer);
    const vnTranslator = await loginCmsApi(request, DEMO_USERS.vnTranslator);
    const vnTenantId = await getTenantIdBySlug(request, 'vn', admin.token);

    const slug = `e2e-workflow-${Date.now()}`;
    const enTitle = `VN E2E Workflow Page ${slug}`;
    const viTitle = `Trang quy trình E2E ${slug}`;
    let pageId: number | null = null;

    try {
      // 1. vn-editor creates a temporary draft page in vn and submits it as `in_review`
      const createRes = await cmsCreate(
        request,
        'pages',
        {
          slug,
          tenant: vnTenantId,
          title: enTitle,
          summary: 'Temporary page for four-eyes editorial workflow E2E verification.',
          reviewStatus: 'draft',
        },
        { token: vnEditor.token },
      );
      expect(createRes.status()).toBe(201);
      const createBody = (await createRes.json()) as { doc: { id: number } };
      pageId = createBody.doc.id;

      // Editor can submit for review
      const submitReviewRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { reviewStatus: 'in_review' },
        { token: vnEditor.token },
      );
      expect(submitReviewRes.status()).toBe(200);

      // Editor is blocked (403) from publishing or approving
      const editorPublishRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { _status: 'published' },
        { token: vnEditor.token },
      );
      expect(editorPublishRes.status()).toBe(403);

      const editorApproveRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { reviewStatus: 'approved' },
        { token: vnEditor.token },
      );
      expect(editorApproveRes.status()).toBe(403);

      // 2. vn-reviewer is blocked (403) from creating or editing content (strict four-eyes)
      const reviewerCreateRes = await cmsCreate(
        request,
        'pages',
        {
          slug: `${slug}-rev-create`,
          tenant: vnTenantId,
          title: 'Should be forbidden',
        },
        { token: vnReviewer.token },
      );
      expect(reviewerCreateRes.status()).toBe(403);

      const reviewerEditTitleRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { title: 'Reviewer must not edit title' },
        { token: vnReviewer.token },
      );
      expect(reviewerEditTitleRes.status()).toBe(403);

      // 3. Log in to CMS Admin UI as vn-reviewer, confirm page appears in PendingReviewsWidget
      await loginToCmsAdmin(page, DEMO_USERS.vnReviewer);
      const reviewWidget = page.getByRole('region', { name: 'Pending editorial reviews' });
      await expect(reviewWidget).toContainText(enTitle);

      // Approve and publish as vn-reviewer
      const approveRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        {
          _status: 'published',
          reviewNotes: 'Approved by E2E four-eyes test.',
          reviewStatus: 'approved',
        },
        { token: vnReviewer.token },
      );
      expect(approveRes.status()).toBe(200);
      const approveBody = (await approveRes.json()) as {
        doc: { reviewedAt?: string | null; reviewedBy?: number | { id: number } | null };
      };
      expect(approveBody.doc.reviewedAt).toBeTruthy();
      expect(approveBody.doc.reviewedBy).toBeTruthy();

      // Verify published page renders on the public storefront
      await page.goto(`${webUrl}/en/local-information/vn/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: enTitle })).toBeVisible();

      // 4. vn-translator can update `vi` localized draft title, blocked (403) on `en`, `ja`, `slug`, publish
      const viTranslateRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { title: viTitle },
        { draft: true, locale: 'vi', token: vnTranslator.token },
      );
      expect(viTranslateRes.status()).toBe(200);

      const enTranslateRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { title: 'Forbidden EN edit' },
        { draft: true, locale: 'en', token: vnTranslator.token },
      );
      expect(enTranslateRes.status()).toBe(403);

      const jaTranslateRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { title: 'Forbidden JA edit' },
        { draft: true, locale: 'ja', token: vnTranslator.token },
      );
      expect(jaTranslateRes.status()).toBe(403);

      const slugEditRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { slug: `${slug}-tampered` },
        { draft: true, locale: 'vi', token: vnTranslator.token },
      );
      expect(slugEditRes.status()).toBe(403);

      const translatorPublishRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { _status: 'published' },
        { locale: 'vi', token: vnTranslator.token },
      );
      expect(translatorPublishRes.status()).toBe(403);

      // Reviewer approves & publishes the localized `vi` translation
      const publishViRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        { _status: 'published', reviewStatus: 'approved' },
        { locale: 'vi', token: vnReviewer.token },
      );
      expect(publishViRes.status()).toBe(200);

      // Verify translated title is live on /vi/local-information/vn/<slug>
      await page.goto(`${webUrl}/vi/local-information/vn/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: viTitle })).toBeVisible();
    } finally {
      if (pageId !== null) {
        await cmsDelete(request, 'pages', pageId, admin.token);
      }
    }
  });

  test('news-manual-draft-save-locale-publish-and-field-locks', async ({
    browser,
    cmsUrl,
    loginToCmsAdmin,
    page,
    request,
    webUrl,
  }) => {
    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const vnEditor = await loginCmsApi(request, DEMO_USERS.vnEditor);
    const vnReviewer = await loginCmsApi(request, DEMO_USERS.vnReviewer);
    const vnTranslator = await loginCmsApi(request, DEMO_USERS.vnTranslator);
    const vnTenantId = await getTenantIdBySlug(request, 'vn', admin.token);

    const slug = `e2e-news-lock-${Date.now()}`;
    const enTitle = `VN Manual Draft News ${slug}`;
    const viTitle = `Tin nháp tiếng Việt ${slug}`;
    let newsId: number | null = null;

    try {
      // 1. vn-editor sees explicit "Save Draft" button (no autosave hiding it, no Publish button)
      await loginToCmsAdmin(page, DEMO_USERS.vnEditor);
      await page.goto(`${cmsUrl}/admin/collections/news/create`);
      await expect(page.getByRole('button', { name: 'Save Draft' })).toBeVisible();
      await expect(page.getByRole('button', { name: /Publish/i })).toHaveCount(0);

      // Create draft news via API for field-lock & per-locale publish checks
      const createRes = await cmsCreate(
        request,
        'news',
        {
          slug,
          tenant: vnTenantId,
          category: 'local-notice',
          title: enTitle,
          summary: 'Manual draft E2E verification article.',
          reviewStatus: 'draft',
        },
        { draft: true, locale: 'en', token: vnEditor.token },
      );
      expect(createRes.status()).toBe(201);
      const createBody = (await createRes.json()) as { doc: { id: number } };
      newsId = createBody.doc.id;

      // 2. vn-translator sees Slug and Title disabled in English; Title enabled in Tiếng Việt
      const translatorContext = await browser.newContext();
      try {
        const translatorPage = await translatorContext.newPage();
        await loginToCmsAdmin(translatorPage, DEMO_USERS.vnTranslator);
        await translatorPage.goto(`${cmsUrl}/admin/collections/news/${newsId}?locale=en`);
        await expect(translatorPage.getByLabel(/^Slug/)).toBeDisabled();
        await expect(translatorPage.getByLabel(/^Title/)).toBeDisabled();

        await translatorPage.goto(`${cmsUrl}/admin/collections/news/${newsId}?locale=vi`);
        await expect(translatorPage.getByLabel(/^Slug/)).toBeDisabled();
        await expect(translatorPage.getByLabel(/^Title/)).toBeEnabled();
      } finally {
        await translatorContext.close();
      }

      // Translator saves a draft vi translation
      const viDraftRes = await cmsUpdate(
        request,
        'news',
        newsId,
        { title: viTitle, _status: 'draft' },
        { draft: true, locale: 'vi', token: vnTranslator.token },
      );
      expect(viDraftRes.status()).toBe(200);

      // 3. vn-reviewer sees Title and Slug disabled and "Publish in English" button
      const reviewerContext = await browser.newContext();
      try {
        const reviewerPage = await reviewerContext.newPage();
        await loginToCmsAdmin(reviewerPage, DEMO_USERS.vnReviewer);
        await reviewerPage.goto(`${cmsUrl}/admin/collections/news/${newsId}?locale=en`);
        await expect(reviewerPage.getByLabel(/^Title/)).toBeDisabled();
        await expect(reviewerPage.getByLabel(/^Slug/)).toBeDisabled();
        await expect(
          reviewerPage.getByRole('button', { name: 'Publish in English' }),
        ).toBeVisible();
      } finally {
        await reviewerContext.close();
      }

      // Publish only English via API (matching defaultLocalePublishOption: 'active')
      const pubEnRes = await cmsUpdate(
        request,
        'news',
        newsId,
        { _status: 'published', reviewStatus: 'approved' },
        { locale: 'en', publishSpecificLocale: 'en', token: vnReviewer.token },
      );
      expect(pubEnRes.status()).toBe(200);

      // Public /vi page falls back to published English (does NOT leak unpublished vi draft)
      const publicContext = await browser.newContext();
      try {
        const publicPage = await publicContext.newPage();
        await publicPage.goto(`${webUrl}/vi/local-information/vn/news/${slug}`);
        await expect(publicPage.getByRole('heading', { level: 1, name: enTitle })).toBeVisible();

        // Explicitly publishing Vietnamese makes the vi translation live
        const pubViRes = await cmsUpdate(
          request,
          'news',
          newsId,
          { _status: 'published' },
          { locale: 'vi', publishSpecificLocale: 'vi', token: vnReviewer.token },
        );
        expect(pubViRes.status()).toBe(200);

        await publicPage.goto(`${webUrl}/vi/local-information/vn/news/${slug}`);
        await expect(publicPage.getByRole('heading', { level: 1, name: viTitle })).toBeVisible();
      } finally {
        await publicContext.close();
      }
    } finally {
      if (newsId !== null) {
        await cmsDelete(request, 'news', newsId, admin.token);
      }
    }
  });
});
