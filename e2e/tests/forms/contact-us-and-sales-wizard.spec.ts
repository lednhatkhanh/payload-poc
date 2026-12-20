import { DEMO_USERS } from '../../env.ts';
// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { expect, test } from '../../fixtures.ts';
import { cmsDelete, cmsFind, loginCmsApi } from '../../helpers/cms-api.ts';

test.describe('Contact Us Hub & Dynamic Forms', () => {
  test('contact-us-and-sales-wizard', async ({ errorRecorder, page, request, webUrl }) => {
    const uniqueEmail = `e2e-sales-${Date.now()}@example.com`;
    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    let createdSubmissionId: number | null = null;

    try {
      // 1. Navigate to `/en/contact-us`
      await page.goto(`${webUrl}/en/contact-us`);
      await expect(
        page.getByRole('heading', { level: 1, name: /How can we help you today/i }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: 'Customer Service' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: 'Sales' })).toBeVisible();

      const directorySearch = page.getByRole('searchbox', { name: /Search country or district/i });
      await directorySearch.fill('Vietnam');
      const visitVnLink = page.locator('aside a[href="/en/local-information/vn"]');
      await expect(visitVnLink).toBeVisible();

      // 2. Navigate to `/en/contact-us/contact-our-sales-team` and test Step 1 validation
      await page.goto(`${webUrl}/en/contact-us/contact-our-sales-team`);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Contact Our Sales Team' }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.locator('main').getByRole('alert')).toContainText(/Step 1/i);

      // 3. Complete Step 1 and advance to Step 2
      await page.getByRole('button', { name: /Sales Enquiry Type/i }).click();
      await page.getByRole('option').first().click();

      await page.getByRole('button', { name: /Your Country\/District/i }).click();
      await page.getByRole('option', { name: 'Vietnam' }).click();

      await page.getByRole('button', { name: /Your Office Location/i }).click();
      await page.getByRole('option').first().click();

      const detailsText = `E2E freight quotation request ${Date.now()}`;
      await page.getByRole('textbox', { name: /Sales Enquiry Details/i }).fill(detailsText);
      await page.getByRole('button', { name: 'Continue' }).click();

      // 4. Test Step 2 validation and Back button preserving Step 1 values
      await expect(page.getByRole('textbox', { name: /First Name/i })).toBeVisible();
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await expect(page.locator('main').getByRole('alert')).toContainText(
        /required contact fields/i,
      );

      await page.getByRole('button', { name: 'Back' }).click();
      await expect(page.getByRole('textbox', { name: /Sales Enquiry Details/i })).toHaveValue(
        detailsText,
      );
      await page.getByRole('button', { name: 'Continue' }).click();

      // 5. Complete Step 2 and submit
      await page.getByRole('textbox', { name: /First Name/i }).fill('Minh');
      await page.getByRole('textbox', { name: /Last Name/i }).fill('Nguyen');

      await page.getByRole('button', { name: /Job Title/i }).click();
      await page.getByRole('option').first().click();

      await page.getByRole('button', { name: /Department/i }).click();
      await page.getByRole('option').first().click();

      await page.getByRole('textbox', { name: /Company Name/i }).fill('ONE E2E Logistics');
      await page.getByRole('textbox', { name: /Company Email/i }).fill(uniqueEmail);
      await page.getByRole('textbox', { name: /Phone Number/i }).fill('2838001234');
      await page.getByRole('checkbox', { name: /Privacy Policy/i }).check({ force: true });

      const submissionResponsePromise = page.waitForResponse(
        (res) => res.url().includes('/api/form-submissions') && res.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      const submissionResponse = await submissionResponsePromise;
      expect(submissionResponse.status()).toBe(201);
      const submissionBody = (await submissionResponse.json()) as { doc?: { id?: number } };
      createdSubmissionId = submissionBody.doc?.id ?? null;

      await expect(page.getByRole('heading', { name: /Sales enquiry received/i })).toBeVisible();
      await expect(page.getByText(uniqueEmail)).toBeVisible();

      // Confirm submission is persisted via CMS API
      const stored = await cmsFind<{
        id: number;
        submissionData: Array<{ field: string; value: string }>;
      }>(request, 'form-submissions', {
        params: { limit: 20, sort: '-createdAt' },
        token: admin.token,
      });
      const match = stored.docs.find((doc) =>
        doc.submissionData.some(
          (entry) => entry.field === 'companyEmail' && entry.value === uniqueEmail,
        ),
      );
      expect(match?.id).toBeTruthy();

      errorRecorder.assertClean();
    } finally {
      if (createdSubmissionId !== null) {
        await cmsDelete(request, 'form-submissions', createdSubmissionId, admin.token);
      }
    }
  });
});
