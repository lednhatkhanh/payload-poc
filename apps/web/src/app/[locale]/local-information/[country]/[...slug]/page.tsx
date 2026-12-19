import type { Navigation, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { notFound } from 'next/navigation';
import type React from 'react';
import { CmsPageView } from '../../../../../components/CmsPageView.tsx';
import { PortalChrome } from '../../../../../components/PortalChrome.tsx';
import {
  getPublishedPageBySlug,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type CountrySubpageProps = {
  params: Promise<{
    country: string;
    locale: string;
    slug: string[];
  }>;
};

export default async function CountrySubpage({
  params,
}: CountrySubpageProps): Promise<React.JSX.Element> {
  const { locale, country, slug } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  const slugPath = slug.join('/');

  let countryTenant: Tenant | null = null;
  try {
    countryTenant = await getTenantBySlug(country);
  } catch {
    countryTenant = null;
  }

  if (!countryTenant || countryTenant.isGlobal) {
    notFound();
  }

  let page: Page | null = null;
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    [page, siteSettings, navigation] = await Promise.all([
      getPublishedPageBySlug(slugPath, { locale: activeLocale, tenantId: countryTenant.id }),
      getTenantSiteSettings(countryTenant.id, activeLocale),
      getTenantNavigation(countryTenant.id, activeLocale),
    ]);
  } catch {
    page = null;
  }

  if (!page) {
    notFound();
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <CmsPageView country={countryTenant} locale={activeLocale} page={page} />
    </PortalChrome>
  );
}
