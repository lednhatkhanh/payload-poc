import type { Navigation, News, SiteSetting, Tenant } from '@repo/payload-types';
import { notFound } from 'next/navigation';
import type React from 'react';
import { NewsDetailView } from '../../../../../../components/NewsDetailView.tsx';
import { PortalChrome } from '../../../../../../components/PortalChrome.tsx';
import {
  getPublishedNewsBySlug,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../../../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type CountryNewsDetailPageProps = {
  params: Promise<{
    locale: string;
    country: string;
    slug: string;
  }>;
};

export default async function CountryNewsDetailPage({
  params,
}: CountryNewsDetailPageProps): Promise<React.JSX.Element> {
  const { locale, country, slug } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let countryTenant: Tenant | null = null;
  let article: News | null = null;
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    countryTenant = await getTenantBySlug(country);
    if (countryTenant && !countryTenant.isGlobal) {
      [article, siteSettings, navigation] = await Promise.all([
        getPublishedNewsBySlug(slug, { locale: activeLocale, tenantId: countryTenant.id }),
        getTenantSiteSettings(countryTenant.id, activeLocale),
        getTenantNavigation(countryTenant.id, activeLocale),
      ]);
    }
  } catch {
    countryTenant = null;
    article = null;
    siteSettings = null;
    navigation = null;
  }

  if (!countryTenant || countryTenant.isGlobal || !article) {
    notFound();
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <NewsDetailView
        article={article}
        backHref={`/${activeLocale}/local-information/${countryTenant.slug}`}
        backLabel={`Back to ${countryTenant.name} Portal`}
        locale={activeLocale}
        tenant={countryTenant}
      />
    </PortalChrome>
  );
}
