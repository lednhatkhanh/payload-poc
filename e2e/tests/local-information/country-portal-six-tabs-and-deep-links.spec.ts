// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { expect, test } from '../../fixtures.ts';

test.describe('Local Information Portals', () => {
  test('country-portal-six-tabs-and-deep-links', async ({ errorRecorder, page, webUrl }) => {
    // 1. Navigate to `/en/local-information/vn`
    await page.goto(`${webUrl}/en/local-information/vn`);
    await expect(page.getByText('Tenant: vn • Locale: en')).toBeVisible();
    const supportBar = page.getByRole('region', { name: 'Local support contacts' });
    await expect(supportBar).toContainText('vn.cs@one-poc.example');
    await expect(supportBar).toContainText('+84 28 3800 0000');

    // 2. Overview tab: news scope filter toggles and local contacts toggle
    const newsScopeGroup = page.getByRole('group', { name: 'Filter news scope' });
    await newsScopeGroup.getByRole('button', { name: /Vietnam Local/i }).click();
    await expect(newsScopeGroup.getByRole('button', { name: /Vietnam Local/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await newsScopeGroup.getByRole('button', { name: /^Global/i }).click();
    await expect(newsScopeGroup.getByRole('button', { name: /^Global/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await newsScopeGroup.getByRole('button', { name: /All News/i }).click();

    const contactsToggle = page.getByRole('group', { name: 'Local contacts view' });
    await contactsToggle.getByRole('button', { name: 'Department Contacts' }).click();
    await expect(
      contactsToggle.getByRole('button', { name: 'Department Contacts' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await contactsToggle.getByRole('button', { name: 'Office List' }).click();

    // 3. Walk through all 6 tabs and their segmented sub-toggles
    const tabList = page.getByRole('tablist', { name: /Vietnam local portal sections/i });
    await tabList.getByRole('tab', { name: 'Import' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: /Import — Procedures & Local Rules/i }),
    ).toBeVisible();

    await tabList.getByRole('tab', { name: 'Export' }).click();
    const exportToggle = page.getByRole('group', { name: 'Export section view' });
    await exportToggle.getByRole('button', { name: 'Procedures & Local Rules' }).click();
    await expect(
      exportToggle.getByRole('button', { name: 'Procedures & Local Rules' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await exportToggle.getByRole('button', { name: 'Schedules & Cut-off' }).click();

    await tabList.getByRole('tab', { name: 'Local Charges' }).click();
    const chargesToggle = page.getByRole('group', { name: 'Local charges view' });
    await chargesToggle.getByRole('button', { name: 'Demurrage & Detention' }).click();
    await expect(
      chargesToggle.getByRole('button', { name: 'Demurrage & Detention' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await chargesToggle.getByRole('button', { name: 'List of Local Charges' }).click();

    await tabList.getByRole('tab', { name: 'Local Solutions' }).click();
    const solutionsToggle = page.getByRole('group', { name: 'Local solutions view' });
    await solutionsToggle.getByRole('button', { name: 'Local Digital Services' }).click();
    await expect(
      solutionsToggle.getByRole('button', { name: 'Local Digital Services' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await solutionsToggle.getByRole('button', { name: 'Local Services' }).click();

    await tabList.getByRole('tab', { name: 'Resources' }).click();
    await expect(page.getByRole('region', { name: /Vietnam online forms/i })).toBeVisible();
    const resourcesToggle = page.getByRole('group', { name: 'Resources view' });
    await resourcesToggle.getByRole('button', { name: 'Guides & Manuals' }).click();
    await resourcesToggle.getByRole('button', { name: 'Useful Files & Links' }).click();
    await resourcesToggle.getByRole('button', { name: 'Form Library' }).click();

    // 4. Deep-link route opens directly with Export tab selected
    await page.goto(`${webUrl}/en/local-information/vn/export`);
    await expect(page.getByRole('tab', { name: 'Export' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // 5. Global corporate subpages render seeded modular shipping blocks
    await page.goto(`${webUrl}/en/services`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main')).toContainText(/FP2|EC1|Service/i);

    await page.goto(`${webUrl}/en/sustainability`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main')).toContainText(/Sustainability|Methanol|Net Zero/i);

    errorRecorder.assertClean();
  });
});
