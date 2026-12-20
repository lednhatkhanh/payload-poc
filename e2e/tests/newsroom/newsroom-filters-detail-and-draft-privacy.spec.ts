// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { expect, test } from '../../fixtures.ts';

test.describe('Unified Newsroom', () => {
  test('newsroom-filters-detail-and-draft-privacy', async ({
    errorRecorder,
    page,
    request,
    webUrl,
  }) => {
    // 1. Navigate to `/en/newsroom` and verify 12 published articles with zero drafts leaked
    await page.goto(`${webUrl}/en/newsroom`);
    await expect(page.getByRole('heading', { level: 1, name: 'Newsroom' })).toBeVisible();
    const filters = page.getByRole('region', { name: 'Newsroom filters' });
    await expect(filters).toContainText('12 articles');

    const newsFeed = page.getByRole('region', { name: 'Published news articles' });
    const feedHtml = await newsFeed.innerHTML();
    expect(feedHtml).not.toContain('global-red-sea-routing-draft');
    expect(feedHtml).not.toContain('vn-thc-tariff-adjustment-2027');
    expect(feedHtml).not.toContain('jp-golden-week-operations-draft');

    // 2. Direct requests to unpublished draft URLs return HTTP 404
    const globalDraftRes = await request.get(
      `${webUrl}/en/newsroom/global/global-red-sea-routing-draft`,
    );
    expect(globalDraftRes.status()).toBe(404);

    const vnDraftRes = await request.get(
      `${webUrl}/en/local-information/vn/news/vn-thc-tariff-adjustment-2027`,
    );
    expect(vnDraftRes.status()).toBe(404);

    // 3. Filter using React Aria Scope and Category selects
    await filters.getByRole('button', { name: /Scope/i }).click();
    await page.getByRole('option', { name: 'Vietnam' }).click();
    await expect(filters).toContainText('1 article');

    await filters.getByRole('button', { name: /Category/i }).click();
    await page.getByRole('option', { name: 'Sustainability' }).click();
    await expect(
      newsFeed.getByRole('heading', { name: /No news articles match your filters/i }),
    ).toBeVisible();

    await newsFeed.getByRole('button', { name: 'Reset filters' }).click();
    await expect(filters).toContainText('12 articles');

    // 4. Click a published article card and verify detail view + featured image
    await newsFeed
      .getByRole('link', { name: /Read article/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/en\/newsroom\/[^/]+\/[^/]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const articleImage = page.locator('article img').first();
    if ((await articleImage.count()) > 0) {
      await expect(articleImage).toBeVisible();
      await expect
        .poll(() =>
          articleImage.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
        )
        .toBe(true);
    }
    await page.getByRole('link', { name: /Back to Newsroom/i }).click();
    await expect(page).toHaveURL(/\/en\/newsroom$/);

    errorRecorder.assertClean();
  });
});
