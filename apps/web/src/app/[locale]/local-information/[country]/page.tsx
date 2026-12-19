import type { Form, Navigation, News, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { notFound } from 'next/navigation';
import type React from 'react';
import { CountryPortalView } from '../../../../components/CountryPortalView.tsx';
import { PortalChrome } from '../../../../components/PortalChrome.tsx';
import {
  getPublishedForms,
  getPublishedNews,
  getPublishedPageBySlug,
  getPublishedPages,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../../lib/locales.ts';
import { isLocalPortalTab } from '../../../../lib/localPortal.ts';

export const dynamic = 'force-dynamic';

type CountryPortalPageProps = {
  params: Promise<{
    locale: string;
    country: string;
  }>;
  searchParams?: Promise<{
    tab?: string;
  }>;
};

export default async function CountryPortalPage({
  params,
  searchParams,
}: CountryPortalPageProps): Promise<React.JSX.Element> {
  const { locale, country } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const initialTab = isLocalPortalTab(resolvedSearchParams?.tab)
    ? resolvedSearchParams.tab
    : 'overview';
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let countryTenant: Tenant | null = null;
  try {
    countryTenant = await getTenantBySlug(country);
  } catch {
    countryTenant = null;
  }

  if (!countryTenant || countryTenant.isGlobal) {
    notFound();
  }

  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;
  let homePage: Page | null = null;
  let pages: Page[] = [];
  let forms: Form[] = [];
  let news: News[] = [];
  let globalNews: News[] = [];

  try {
    const globalTenant = await getTenantBySlug('global');
    [siteSettings, navigation, homePage, pages, forms, news, globalNews] = await Promise.all([
      getTenantSiteSettings(countryTenant.id, activeLocale),
      getTenantNavigation(countryTenant.id, activeLocale),
      getPublishedPageBySlug('home', { locale: activeLocale, tenantId: countryTenant.id }),
      getPublishedPages({ locale: activeLocale, tenantId: countryTenant.id }),
      getPublishedForms({ locale: activeLocale, tenantId: countryTenant.id }),
      getPublishedNews({ locale: activeLocale, tenantId: countryTenant.id }),
      globalTenant
        ? getPublishedNews({ locale: activeLocale, tenantId: globalTenant.id, limit: 12 })
        : Promise.resolve([]),
    ]);
  } catch {
    siteSettings = null;
    navigation = null;
    homePage = null;
    pages = [];
    forms = [];
    news = [];
    globalNews = [];
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <CountryPortalView
        country={countryTenant}
        forms={forms}
        globalNews={globalNews}
        homePage={homePage}
        initialTab={initialTab}
        locale={activeLocale}
        navigation={navigation}
        news={news}
        pages={pages}
        siteSettings={siteSettings}
      />
    </PortalChrome>
  );
}
