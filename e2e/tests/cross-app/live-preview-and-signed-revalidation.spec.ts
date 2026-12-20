// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { DEMO_USERS, DRAFT_PREVIEW_SECRET } from '../../env.ts';
import { expect, test } from '../../fixtures.ts';
import {
  cmsCreate,
  cmsDelete,
  cmsUpdate,
  getTenantIdBySlug,
  loginCmsApi,
  triggerSignedRevalidation,
} from '../../helpers/cms-api.ts';

test.describe('Cross-App Integration', () => {
  test('live-preview-and-signed-revalidation', async ({
    cmsUrl,
    loginToCmsAdmin,
    page,
    request,
    webUrl,
  }) => {
    // 1. Security: /api/draft without secret or without auth cookie returns 401
    // Run BEFORE loginCmsApi so the shared Playwright request context has no session cookie.
    const noSecretRes = await request.get(`${webUrl}/api/draft?path=/en`);
    expect(noSecretRes.status()).toBe(401);

    const noAuthRes = await request.get(
      `${webUrl}/api/draft?path=/en&previewSecret=${encodeURIComponent(DRAFT_PREVIEW_SECRET)}`,
    );
    expect(noAuthRes.status()).toBe(401);

    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const vnTenantId = await getTenantIdBySlug(request, 'vn', admin.token);
    const slug = `e2e-preview-${Date.now()}`;
    const draftTitle = `Draft Live Preview Title ${slug}`;
    const publishedTitle = `Published Revalidated Title ${slug}`;
    let pageId: number | null = null;

    try {
      // 2. Create unpublished draft page in vn and open Live Preview in CMS Admin
      const createRes = await cmsCreate(
        request,
        'pages',
        {
          slug,
          tenant: vnTenantId,
          title: draftTitle,
          summary: 'Unpublished draft used to verify cross-app Live Preview iframe.',
          _status: 'draft',
        },
        { token: admin.token },
      );
      expect(createRes.status()).toBe(201);
      pageId = ((await createRes.json()) as { doc: { id: number } }).doc.id;

      await loginToCmsAdmin(page, DEMO_USERS.globalAdmin);
      await page.goto(`${cmsUrl}/admin/collections/pages/${pageId}`);

      const livePreviewToggle = page.getByRole('button', { name: /Live Preview/i });
      await expect(livePreviewToggle).toBeVisible();
      await livePreviewToggle.click();

      // Verify Live Preview iframe loads the draft from the storefront
      const previewIframe = page.locator('main iframe').first();
      await expect(previewIframe).toBeVisible();
      const previewFrame = page.frameLocator('main iframe').first();
      await expect(previewFrame.getByRole('heading', { level: 1, name: draftTitle })).toBeVisible({
        timeout: 30_000,
      });

      // Verify configured breakpoint options (Mobile, Tablet, Desktop)
      const breakpointButton = page.getByRole('main').getByRole('button', { name: 'Responsive' });
      await expect(breakpointButton).toBeVisible();
      await breakpointButton.click();
      await expect(page.getByText('Mobile', { exact: true })).toBeVisible();
      await expect(page.getByText('Tablet', { exact: true })).toBeVisible();
      await expect(page.getByText('Desktop', { exact: true })).toBeVisible();
      await page.keyboard.press('Escape');

      // 3. Signed on-demand revalidation checks
      const unsignedReval = await request.post(`${webUrl}/api/revalidate`, {
        data: JSON.stringify({ tags: ['pages'] }),
        headers: { 'Content-Type': 'application/json' },
      });
      expect(unsignedReval.status()).toBe(401);

      const badSigReval = await request.post(`${webUrl}/api/revalidate`, {
        data: JSON.stringify({ tags: ['pages'] }),
        headers: {
          'Content-Type': 'application/json',
          'X-Revalidation-Signature': 'sha256=deadbeef',
        },
      });
      expect(badSigReval.status()).toBe(401);

      const validReval = await triggerSignedRevalidation(request, {
        paths: [`/en/local-information/vn/${slug}`],
        tags: ['pages'],
      });
      expect(validReval.status()).toBe(200);
      expect(await validReval.json()).toMatchObject({ revalidated: true });

      // 4. Publish an updated title and verify it renders immediately on the storefront
      const publishRes = await cmsUpdate(
        request,
        'pages',
        pageId,
        {
          _status: 'published',
          reviewStatus: 'approved',
          title: publishedTitle,
        },
        { token: admin.token },
      );
      expect(publishRes.status()).toBe(200);

      await page.goto(`${webUrl}/en/local-information/vn/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: publishedTitle })).toBeVisible();
    } finally {
      if (pageId !== null) {
        await cmsDelete(request, 'pages', pageId, admin.token);
      }
    }
  });
});
