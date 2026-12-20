// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { DEMO_USERS } from '../../env.ts';
import { expect, test } from '../../fixtures.ts';
import {
  cmsCreate,
  cmsDelete,
  cmsFind,
  getTenantIdBySlug,
  loginCmsApi,
} from '../../helpers/cms-api.ts';

type FormSubmissionDoc = {
  id: number;
  submissionData: Array<{ field: string; value: string }>;
  tenant: number | { id: number; slug?: string };
};

function extractTenantId(tenant: FormSubmissionDoc['tenant']): number {
  return typeof tenant === 'object' ? tenant.id : tenant;
}

test.describe('Contact Us Hub & Dynamic Forms', () => {
  test('vn-bl-amendment-and-tenant-isolation', async ({ errorRecorder, page, request, webUrl }) => {
    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const vnReviewer = await loginCmsApi(request, DEMO_USERS.vnReviewer);
    const jpReviewer = await loginCmsApi(request, DEMO_USERS.jpReviewer);
    const vnTenantId = await getTenantIdBySlug(request, 'vn', admin.token);
    const jpTenantId = await getTenantIdBySlug(request, 'jp', admin.token);

    const uniqueBl = `ONEUVN${Date.now()}`;
    const spoofBl = `ONEUSPOOF${Date.now()}`;
    const createdIds: number[] = [];

    try {
      // 1. Navigate to `/en/local-information/vn/resources` and verify empty validation
      await page.goto(`${webUrl}/en/local-information/vn/resources`);
      const vnFormsRegion = page.getByRole('region', { name: /Vietnam online forms/i });
      await expect(vnFormsRegion).toBeVisible();
      await vnFormsRegion.getByRole('button', { name: 'Submit Amendment' }).click();
      await expect(vnFormsRegion.getByRole('alert')).toBeVisible();

      // 2. Submit valid B/L amendment form with unique booking marker
      await vnFormsRegion.getByRole('textbox', { name: /Bill of Lading/i }).fill(uniqueBl);
      await vnFormsRegion
        .getByRole('textbox', { name: /Contact Email/i })
        .fill('vn-e2e@example.com');
      await vnFormsRegion
        .getByRole('textbox', { name: /Requested Amendment Details/i })
        .fill('Update consignee address for E2E test.');

      const createPromise = page.waitForResponse(
        (res) => res.url().includes('/api/form-submissions') && res.request().method() === 'POST',
      );
      await vnFormsRegion.getByRole('button', { name: 'Submit Amendment' }).click();
      const createRes = await createPromise;
      expect(createRes.status()).toBe(201);
      const createBody = (await createRes.json()) as { doc?: { id?: number } };
      if (createBody.doc?.id) {
        createdIds.push(createBody.doc.id);
      }

      await expect(
        vnFormsRegion.getByText(/Your Vietnam B\/L amendment request has been logged/i),
      ).toBeVisible();

      // 3. Verify tenant scoping: vn-reviewer sees submission, jp-reviewer sees zero matches
      const vnList = await cmsFind<FormSubmissionDoc>(request, 'form-submissions', {
        params: { limit: 25, sort: '-createdAt' },
        token: vnReviewer.token,
      });
      const vnMatch = vnList.docs.find((doc) =>
        doc.submissionData.some((entry) => entry.field === 'blNumber' && entry.value === uniqueBl),
      );
      expect(vnMatch).toBeTruthy();
      if (vnMatch) {
        expect(extractTenantId(vnMatch.tenant)).toBe(vnTenantId);
      }

      const jpList = await cmsFind<FormSubmissionDoc>(request, 'form-submissions', {
        params: { limit: 25, sort: '-createdAt' },
        token: jpReviewer.token,
      });
      const jpMatch = jpList.docs.find((doc) =>
        doc.submissionData.some((entry) => entry.field === 'blNumber' && entry.value === uniqueBl),
      );
      expect(jpMatch).toBeUndefined();

      // 4. Anti-spoofing: unauthenticated POST with spoofed `tenant: jpTenantId` still stamps `vn`
      const vnForms = await cmsFind<{ id: number; slug: string }>(request, 'forms', {
        params: { limit: 1, 'where[slug][equals]': 'vn-bl-amendment' },
        token: admin.token,
      });
      const vnFormId = vnForms.docs[0]?.id;
      expect(vnFormId).toBeTruthy();

      const spoofRes = await cmsCreate(request, 'form-submissions', {
        form: vnFormId,
        submissionData: [
          { field: 'blNumber', value: spoofBl },
          { field: 'contactEmail', value: 'spoof@example.com' },
          { field: 'amendmentNotes', value: 'Attempted cross-tenant spoofing' },
        ],
        tenant: jpTenantId,
      });
      expect(spoofRes.status()).toBe(201);
      const spoofBody = (await spoofRes.json()) as { doc?: FormSubmissionDoc };
      if (spoofBody.doc?.id) {
        createdIds.push(spoofBody.doc.id);
      }
      expect(spoofBody.doc ? extractTenantId(spoofBody.doc.tenant) : null).toBe(vnTenantId);

      errorRecorder.assertClean();
    } finally {
      for (const id of createdIds) {
        await cmsDelete(request, 'form-submissions', id, admin.token);
      }
    }
  });
});
