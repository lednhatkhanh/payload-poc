import type { Navigation, News, SiteSetting, Tenant } from '@repo/payload-types';
import type React from 'react';
import { NewsroomView } from '../../../components/NewsroomView.tsx';
import { PortalChrome } from '../../../components/PortalChrome.tsx';
import {
  getPublishedNews,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
  getTenants,
} from '../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type NewsroomPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function NewsroomPage({
  params,
}: NewsroomPageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let tenants: Tenant[] = [];
  let articles: News[] = [];
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    const [allTenants, allNews, globalTenant] = await Promise.all([
      getTenants(),
      getPublishedNews({ locale: activeLocale, limit: 100 }),
      getTenantBySlug('global'),
    ]);
    tenants = allTenants;
    articles = allNews;

    if (globalTenant) {
      [siteSettings, navigation] = await Promise.all([
        getTenantSiteSettings(globalTenant.id, activeLocale),
        getTenantNavigation(globalTenant.id, activeLocale),
      ]);
    }
  } catch {
    tenants = [];
    articles = [];
    siteSettings = null;
    navigation = null;
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <NewsroomView articles={articles} locale={activeLocale} tenants={tenants} />
    </PortalChrome>
  );
}
