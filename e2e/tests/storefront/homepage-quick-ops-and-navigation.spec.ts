// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { expect, test } from '../../fixtures.ts';

test.describe('Storefront & Navigation', () => {
  test('homepage-quick-ops-and-navigation', async ({ errorRecorder, page, webUrl }) => {
    // 1. Navigate to `/` on the storefront
    await page.goto(`${webUrl}/`);
    await expect(page).toHaveURL(/\/en\/?$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /ONE Global Container Shipping/i }),
    ).toBeVisible();

    const heroImage = page.locator('main section').first().locator('img').first();
    await expect(heroImage).toBeVisible();
    await expect
      .poll(() =>
        heroImage.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
      )
      .toBe(true);

    // 2. Inspect the primary navigation bar for duplicate links
    const primaryNav = page.getByRole('navigation', { name: 'Primary' });
    await expect(primaryNav).toBeVisible();
    const navLinks = primaryNav.getByRole('link');
    const navLinkCount = await navLinks.count();
    const labels: string[] = [];
    const hrefs: string[] = [];
    for (let i = 0; i < navLinkCount; i += 1) {
      const link = navLinks.nth(i);
      labels.push((await link.innerText()).trim());
      hrefs.push((await link.getAttribute('href')) ?? '');
    }
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    await expect(primaryNav.getByRole('link', { name: 'Services' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Sustainability' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Local Information' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Newsroom' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Contact Us' })).toBeVisible();
    await expect(primaryNav.getByRole('button', { name: 'Track Cargo' })).toBeVisible();

    // 3. Click the Track Cargo button in the header
    await primaryNav.getByRole('button', { name: 'Track Cargo' }).click();
    const quickOpsInput = page.locator('#quick-ops-input');
    await expect(quickOpsInput).toBeFocused();

    // 4. Enter ONEU9876543 and click Track Shipment
    await quickOpsInput.fill('ONEU9876543');
    const quickOpsSection = page.getByRole('region', { name: 'Quick shipping operations' });
    await quickOpsSection.getByRole('button', { name: 'Track Shipment' }).click();
    const trackingOutput = quickOpsSection.locator('output');
    await expect(trackingOutput).toBeVisible();
    await expect(trackingOutput).toContainText('ONEU9876543');
    await expect(trackingOutput).toContainText('In Transit — On Schedule');
    await expect(trackingOutput).toContainText('ONE APUS');
    await expect(trackingOutput).toContainText('FP2 Europe Express');
    await trackingOutput.getByRole('button', { name: 'Dismiss' }).click();
    await expect(trackingOutput).toBeHidden();

    // 5. Switch the Quick Operations bar to Schedules and click Find Vessel Schedule
    await quickOpsSection.getByRole('button', { name: 'Schedules' }).click();
    await quickOpsSection.getByRole('button', { name: 'Find Vessel Schedule' }).click();
    await expect(page).toHaveURL(/\/en\/services$/);

    // 6. Return to `/en`, switch to Quote, and click Request Quote
    await page.goto(`${webUrl}/en`);
    const quickOpsReturn = page.getByRole('region', { name: 'Quick shipping operations' });
    await quickOpsReturn.getByRole('button', { name: 'Quote' }).click();
    await quickOpsReturn.getByRole('button', { name: 'Request Quote' }).click();
    await expect(page).toHaveURL(/\/en\/contact-us\/contact-our-sales-team$/);

    // 7. Inspect the homepage Online Shipping Forms band on `/en`
    await page.goto(`${webUrl}/en`);
    const formsBand = page.getByRole('region', { name: 'Global shipping forms' });
    await expect(formsBand).toBeVisible();
    await expect(formsBand.getByRole('heading', { name: 'Global Shipping Inquiry' })).toBeVisible();
    await expect(formsBand.getByRole('heading', { name: 'Contact Our Sales Team' })).toBeVisible();
    await expect(
      formsBand.getByRole('link', { name: 'Launch 2-Step Sales Inquiry' }),
    ).toBeVisible();
    await expect(formsBand.getByLabel('Sales Enquiry Type')).toHaveCount(0);

    // 8. Resize viewport to mobile (`375×812`) and verify no horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);

    errorRecorder.assertClean();
  });
});
