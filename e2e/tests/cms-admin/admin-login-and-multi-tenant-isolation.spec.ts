// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { DEMO_USERS } from '../../env.ts';
import { expect, test } from '../../fixtures.ts';
import { cmsFind, loginCmsApi } from '../../helpers/cms-api.ts';

test.describe('CMS Admin, 7-Role RBAC & Audit Logs', () => {
  test('admin-login-and-multi-tenant-isolation', async ({
    browser,
    cmsUrl,
    loginToCmsAdmin,
    page,
    request,
  }) => {
    // 1. Log in as global-admin and verify global banner, review widget, and counts
    await loginToCmsAdmin(page, DEMO_USERS.globalAdmin);
    await expect(page.getByText('CMS Active')).toBeVisible();
    const globalReviewWidget = page.getByRole('region', { name: 'Pending editorial reviews' });
    await expect(globalReviewWidget).toBeVisible();
    await expect(globalReviewWidget).toContainText('All tenants (Global scope)');

    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const [tenants, pages, news, forms, users] = await Promise.all([
      cmsFind(request, 'tenants', { params: { limit: 1 }, token: admin.token }),
      cmsFind(request, 'pages', { params: { limit: 1 }, token: admin.token }),
      cmsFind(request, 'news', { params: { limit: 1 }, token: admin.token }),
      cmsFind(request, 'forms', { params: { limit: 1 }, token: admin.token }),
      cmsFind(request, 'users', { params: { limit: 1 }, token: admin.token }),
    ]);

    expect(tenants.totalDocs).toBe(27);
    expect(pages.totalDocs).toBe(16);
    expect(news.totalDocs).toBe(15);
    expect(forms.totalDocs).toBe(8);
    expect(users.totalDocs).toBe(10);

    // 2. In a fresh isolated context, log in as vn-editor and verify tenant isolation
    const vnContext = await browser.newContext();
    try {
      const vnPage = await vnContext.newPage();
      await loginToCmsAdmin(vnPage, DEMO_USERS.vnEditor);
      const vnReviewWidget = vnPage.getByRole('region', { name: 'Pending editorial reviews' });
      await expect(vnReviewWidget).toBeVisible();
      await expect(vnReviewWidget).toContainText('Assigned tenant scope');

      // Audit Logs should be hidden from navigation for vn-editor
      await expect(vnPage.getByRole('link', { name: 'Audit Logs' })).toHaveCount(0);

      // Navigate to Pages & News lists and verify exact Vietnam-only counts
      const vnApi = await loginCmsApi(request, DEMO_USERS.vnEditor);
      const vnPages = await cmsFind<{ slug: string }>(request, 'pages', {
        params: { limit: 20 },
        token: vnApi.token,
      });
      const vnNews = await cmsFind<{ slug: string }>(request, 'news', {
        params: { limit: 20 },
        token: vnApi.token,
      });

      expect(vnPages.totalDocs).toBe(3);
      expect(vnNews.totalDocs).toBe(2);

      await vnPage.goto(`${cmsUrl}/admin/collections/pages`);
      await expect(vnPage.getByRole('cell', { name: 'terminal-guide' })).toBeVisible();
      await expect(vnPage.getByRole('cell', { name: 'customs-afr-guide' })).toHaveCount(0);
    } finally {
      await vnContext.close();
    }
  });
});
