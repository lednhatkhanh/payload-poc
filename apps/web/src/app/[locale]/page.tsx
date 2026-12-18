import type { Navigation, Page, SiteSetting } from '@repo/payload-types';
import type React from 'react';
import { PortalShell } from '../../components/PortalShell.tsx';
import {
  getPublishedPageBySlug,
  getPublishedPages,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type LocaleHomePageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function LocaleHomePage({
  params,
}: LocaleHomePageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let starterPage: Page | null = null;
  let pages: Page[] = [];
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    const globalTenant = await getTenantBySlug('global');
    const tenantId = globalTenant?.id;

    [starterPage, pages, siteSettings, navigation] = await Promise.all([
      getPublishedPageBySlug('home', { locale: activeLocale, tenantId }),
      getPublishedPages({ locale: activeLocale, tenantId }),
      tenantId !== undefined
        ? getTenantSiteSettings(tenantId, activeLocale)
        : Promise.resolve(null),
      tenantId !== undefined ? getTenantNavigation(tenantId, activeLocale) : Promise.resolve(null),
    ]);
  } catch {
    // Allow initial rendering or offline startup before CMS is running.
    starterPage = null;
    pages = [];
    siteSettings = null;
    navigation = null;
  }

  return (
    <PortalShell
      locale={activeLocale}
      navigation={navigation}
      pages={pages}
      siteSettings={siteSettings}
      starterPage={starterPage}
    />
  );
}
