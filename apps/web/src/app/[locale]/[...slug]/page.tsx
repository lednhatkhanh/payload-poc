import type { Navigation, Page, SiteSetting } from '@repo/payload-types';
import { notFound } from 'next/navigation';
import type React from 'react';
import { CmsPageView } from '../../../components/CmsPageView.tsx';
import { PortalChrome } from '../../../components/PortalChrome.tsx';
import {
  getPublishedPageBySlug,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type GlobalSubpageProps = {
  params: Promise<{
    locale: string;
    slug: string[];
  }>;
};

export default async function GlobalSubpage({
  params,
}: GlobalSubpageProps): Promise<React.JSX.Element> {
  const { locale, slug } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  const slugPath = slug.join('/');

  let page: Page | null = null;
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    const globalTenant = await getTenantBySlug('global');
    const tenantId = globalTenant?.id;

    [page, siteSettings, navigation] = await Promise.all([
      getPublishedPageBySlug(slugPath, { locale: activeLocale, tenantId }),
      tenantId !== undefined
        ? getTenantSiteSettings(tenantId, activeLocale)
        : Promise.resolve(null),
      tenantId !== undefined ? getTenantNavigation(tenantId, activeLocale) : Promise.resolve(null),
    ]);
  } catch {
    page = null;
  }

  if (!page) {
    notFound();
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <CmsPageView locale={activeLocale} page={page} />
    </PortalChrome>
  );
}
