// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { expect, test } from '../../fixtures.ts';

test.describe('Internationalization & English Fallback', () => {
  test('locale-switching-and-english-fallback', async ({
    errorRecorder,
    page,
    request,
    webUrl,
  }) => {
    // 1. Open `/en/local-information/jp` and switch LocaleSwitcher to Japanese
    await page.goto(`${webUrl}/en/local-information/jp`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByText('Tenant: jp • Locale: en')).toBeVisible();

    await page.getByRole('button', { name: /Language/i }).click();
    await page.getByRole('option', { name: '日本語' }).click();
    await expect(page).toHaveURL(/\/ja\/local-information\/jp$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByText('Tenant: jp • Locale: ja')).toBeVisible();

    // 2. Switch LocaleSwitcher to Vietnamese while preserving `jp` tenant slug
    await page.getByRole('button', { name: /Language/i }).click();
    await page.getByRole('option', { name: 'Tiếng Việt' }).click();
    await expect(page).toHaveURL(/\/vi\/local-information\/jp$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByText('Tenant: jp • Locale: vi')).toBeVisible();

    // 3. Navigate to `/ja/services` and verify Japanese title with English fallback
    await page.goto(`${webUrl}/ja/services`);
    await expect(
      page.getByRole('heading', { level: 1, name: 'グローバル定期船サービス' }),
    ).toBeVisible();
    await expect(page.locator('main')).toContainText(/[A-Za-z]{4,}/);

    // 4. Navigate to `/vi/newsroom` and verify Vietnamese localized FP2 title with English fallback
    await page.goto(`${webUrl}/vi/newsroom`);
    const newsFeed = page.getByRole('region', { name: 'Published news articles' });
    await expect(newsFeed).toContainText('FP2');

    // 5. Request unsupported locale `/fr`
    const frResponse = await request.get(`${webUrl}/fr`);
    expect(frResponse.status()).toBe(404);

    errorRecorder.assertClean();
  });
});
