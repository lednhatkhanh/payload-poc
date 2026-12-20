import { test } from './fixtures.ts';

test('seed', async ({ page, webUrl }) => {
  await page.goto(`${webUrl}/en`);
});
