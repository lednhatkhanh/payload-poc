// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { expect, test } from '../../fixtures.ts';

const EXPECTED_REGIONS = [
  'Africa',
  'Asia',
  'Europe',
  'Latin America',
  'Middle East',
  'North America',
  'Oceania',
] as const;

test.describe('Local Information Portals', () => {
  test('directory-region-filter-and-search', async ({ errorRecorder, page, webUrl }) => {
    // 1. Navigate to `/en/local-information`
    await page.goto(`${webUrl}/en/local-information`);
    await expect(
      page.getByRole('heading', { level: 1, name: /Regional & Country Portals/i }),
    ).toBeVisible();
    await expect(page.getByText(/26 Country Portals/i)).toBeVisible();

    for (const region of EXPECTED_REGIONS) {
      await expect(page.getByRole('heading', { level: 2, name: region })).toBeVisible();
    }

    // 2. Click the Asia region filter pill
    const filterBar = page.getByRole('region', { name: 'Filter regions and countries' });
    await filterBar.getByRole('button', { name: 'Asia', exact: true }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Asia' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Europe' })).toBeHidden();

    // 3. Click All Regions
    await filterBar.getByRole('button', { name: 'All Regions' }).click();
    for (const region of EXPECTED_REGIONS) {
      await expect(page.getByRole('heading', { level: 2, name: region })).toBeVisible();
    }

    // 4. Search by country name, ISO code, and unmatched string
    const main = page.locator('main');
    const searchInput = filterBar.getByRole('searchbox', { name: 'Search country' });
    await searchInput.fill('Vietnam');
    await expect(main.getByRole('link', { name: /Vietnam/i })).toBeVisible();
    await expect(main.getByRole('link', { name: /Germany/i })).toBeHidden();

    await searchInput.fill('JP');
    await expect(main.getByRole('link', { name: /Japan/i })).toBeVisible();
    await expect(main.getByRole('link', { name: /Vietnam/i })).toBeHidden();

    await searchInput.fill('ZZZZZZ');
    await expect(main.getByText(/match "ZZZZZZ"/i).first()).toBeVisible();

    // 5. Clear search, search Vietnam, and navigate to `/en/local-information/vn`
    await searchInput.fill('Vietnam');
    await main.getByRole('link', { name: /Vietnam/i }).click();
    await expect(page).toHaveURL(/\/en\/local-information\/vn$/);

    errorRecorder.assertClean();
  });
});
