import { test as base, expect, type Page } from '@playwright/test';
import { CMS_URL, DEMO_USER_PASSWORD, WEB_URL } from './env.ts';

export { expect };

export type ErrorRecorder = {
  consoleErrors: string[];
  pageErrors: string[];
  assertClean: () => void;
};

export type E2EFixtures = {
  cmsUrl: string;
  errorRecorder: ErrorRecorder;
  loginToCmsAdmin: (page: Page, email: string, password?: string) => Promise<void>;
  webUrl: string;
};

function isIgnoredConsoleError(text: string): boolean {
  // Next.js dev overlays or expected intentional 404/401 probe tests handle their own assertions.
  return text.includes('favicon.ico');
}

export const test = base.extend<E2EFixtures>({
  cmsUrl: CMS_URL,
  webUrl: WEB_URL,
  errorRecorder: async ({ page }, use) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    const onConsole = (message: { text: () => string; type: () => string }): void => {
      if (message.type() === 'error') {
        const text = message.text();
        if (!isIgnoredConsoleError(text)) {
          consoleErrors.push(text);
        }
      }
    };

    const onPageError = (error: Error): void => {
      pageErrors.push(error.message);
    };

    page.on('console', onConsole);
    page.on('pageerror', onPageError);

    await use({
      consoleErrors,
      pageErrors,
      assertClean: () => {
        expect(pageErrors, `Unexpected page errors: ${pageErrors.join('\n')}`).toEqual([]);
        expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join('\n')}`).toEqual([]);
      },
    });

    page.off('console', onConsole);
    page.off('pageerror', onPageError);
  },
  loginToCmsAdmin: async ({ cmsUrl }, use) => {
    await use(async (page: Page, email: string, password: string = DEMO_USER_PASSWORD) => {
      await page.goto(`${cmsUrl}/admin/login`, { waitUntil: 'networkidle' });
      const emailInput = page.getByRole('textbox', { name: /^Email/ });
      const passwordInput = page.getByRole('textbox', { name: /^Password/ });
      const loginButton = page.getByRole('button', { name: 'Login' });

      await expect(async () => {
        if (!page.url().includes('/admin/login')) {
          return;
        }
        await emailInput.fill(email);
        await passwordInput.fill(password);
        await expect(emailInput).toHaveValue(email);
        await expect(passwordInput).toHaveValue(password);
        await loginButton.click();
        await expect(page).toHaveURL(/\/admin(?!\/login)/, { timeout: 10_000 });
      }).toPass({ timeout: 25_000 });
    });
  },
});
