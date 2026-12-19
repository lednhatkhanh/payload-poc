import type { Navigation, Page, SiteSetting } from '@repo/payload-types';
import { draftMode, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import type React from 'react';
import { CmsPageView } from '../../../components/CmsPageView.tsx';
import { LivePreviewPageView } from '../../../components/LivePreviewPageView.tsx';
import { PortalChrome } from '../../../components/PortalChrome.tsx';
import {
  getPublishedPageBySlug,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
} from '../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../lib/locales.ts';
import { resolvePublicCmsOrigin } from '../../../lib/preview.ts';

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
  const { isEnabled: isDraft } = await draftMode();
  const cookieHeader = isDraft ? ((await headers()).get('cookie') ?? undefined) : undefined;

  let page: Page | null = null;
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    const globalTenant = await getTenantBySlug('global');
    const tenantId = globalTenant?.id;

    [page, siteSettings, navigation] = await Promise.all([
      getPublishedPageBySlug(slugPath, {
        cookie: cookieHeader,
        draft: isDraft,
        locale: activeLocale,
        tenantId,
      }),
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
      {isDraft ? (
        <LivePreviewPageView
          locale={activeLocale}
          page={page}
          serverURL={resolvePublicCmsOrigin()}
        />
      ) : (
        <CmsPageView locale={activeLocale} page={page} />
      )}
    </PortalChrome>
  );
}
