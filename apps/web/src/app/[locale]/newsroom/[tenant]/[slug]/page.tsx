import type { Navigation, News, SiteSetting, Tenant } from '@repo/payload-types';
import { draftMode, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import type React from 'react';
import { LivePreviewNewsDetailView } from '../../../../../components/LivePreviewNewsDetailView.tsx';
import { NewsDetailView } from '../../../../../components/NewsDetailView.tsx';
import { PortalChrome } from '../../../../../components/PortalChrome.tsx';
import {
  getPublishedNewsBySlug,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../../../lib/locales.ts';
import { resolvePublicCmsOrigin } from '../../../../../lib/preview.ts';

export const dynamic = 'force-dynamic';

type NewsroomDetailPageProps = {
  params: Promise<{
    locale: string;
    tenant: string;
    slug: string;
  }>;
};

export default async function NewsroomDetailPage({
  params,
}: NewsroomDetailPageProps): Promise<React.JSX.Element> {
  const { locale, tenant, slug } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  const { isEnabled: isDraft } = await draftMode();
  const cookieHeader = isDraft ? ((await headers()).get('cookie') ?? undefined) : undefined;

  let tenantDoc: Tenant | null = null;
  let article: News | null = null;
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    tenantDoc = await getTenantBySlug(tenant);
    if (tenantDoc) {
      [article, siteSettings, navigation] = await Promise.all([
        getPublishedNewsBySlug(slug, {
          cookie: cookieHeader,
          draft: isDraft,
          locale: activeLocale,
          tenantId: tenantDoc.id,
        }),
        getTenantSiteSettings(tenantDoc.id, activeLocale),
        getTenantNavigation(tenantDoc.id, activeLocale),
      ]);
    }
  } catch {
    tenantDoc = null;
    article = null;
    siteSettings = null;
    navigation = null;
  }

  if (!tenantDoc || !article) {
    notFound();
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      {isDraft ? (
        <LivePreviewNewsDetailView
          article={article}
          backHref={`/${activeLocale}/newsroom`}
          backLabel="Back to Newsroom"
          locale={activeLocale}
          serverURL={resolvePublicCmsOrigin()}
          tenant={tenantDoc}
        />
      ) : (
        <NewsDetailView
          article={article}
          backHref={`/${activeLocale}/newsroom`}
          backLabel="Back to Newsroom"
          locale={activeLocale}
          tenant={tenantDoc}
        />
      )}
    </PortalChrome>
  );
}
