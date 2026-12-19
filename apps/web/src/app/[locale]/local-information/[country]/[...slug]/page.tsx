import type { Form, Navigation, News, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { draftMode, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import type React from 'react';
import { CmsPageView } from '../../../../../components/CmsPageView.tsx';
import { CountryPortalView } from '../../../../../components/CountryPortalView.tsx';
import { LivePreviewPageView } from '../../../../../components/LivePreviewPageView.tsx';
import { PortalChrome } from '../../../../../components/PortalChrome.tsx';
import {
  getPublishedForms,
  getPublishedNews,
  getPublishedPageBySlug,
  getPublishedPages,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../../../lib/locales.ts';
import { isLocalPortalTab } from '../../../../../lib/localPortal.ts';
import { resolvePublicCmsOrigin } from '../../../../../lib/preview.ts';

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
  const { isEnabled: isDraft } = await draftMode();
  const cookieHeader = isDraft ? ((await headers()).get('cookie') ?? undefined) : undefined;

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
      getPublishedPageBySlug(slugPath, {
        cookie: cookieHeader,
        draft: isDraft,
        locale: activeLocale,
        tenantId: countryTenant.id,
      }),
      getTenantSiteSettings(countryTenant.id, activeLocale),
      getTenantNavigation(countryTenant.id, activeLocale),
    ]);
  } catch {
    page = null;
  }

  if (!page && !isDraft && isLocalPortalTab(slugPath)) {
    let homePage: Page | null = null;
    let pages: Page[] = [];
    let forms: Form[] = [];
    let news: News[] = [];
    let globalNews: News[] = [];

    try {
      const globalTenant = await getTenantBySlug('global');
      [homePage, pages, forms, news, globalNews] = await Promise.all([
        getPublishedPageBySlug('home', { locale: activeLocale, tenantId: countryTenant.id }),
        getPublishedPages({ locale: activeLocale, tenantId: countryTenant.id }),
        getPublishedForms({ locale: activeLocale, tenantId: countryTenant.id }),
        getPublishedNews({ locale: activeLocale, tenantId: countryTenant.id }),
        globalTenant
          ? getPublishedNews({ locale: activeLocale, tenantId: globalTenant.id, limit: 12 })
          : Promise.resolve([]),
      ]);
    } catch {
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
          initialTab={slugPath}
          locale={activeLocale}
          navigation={navigation}
          news={news}
          pages={pages}
          siteSettings={siteSettings}
        />
      </PortalChrome>
    );
  }

  if (!page) {
    notFound();
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      {isDraft ? (
        <LivePreviewPageView
          country={countryTenant}
          locale={activeLocale}
          page={page}
          serverURL={resolvePublicCmsOrigin()}
        />
      ) : (
        <CmsPageView country={countryTenant} locale={activeLocale} page={page} />
      )}
    </PortalChrome>
  );
}
