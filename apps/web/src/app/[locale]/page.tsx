import type { Page } from '@repo/payload-types';
import type React from 'react';
import { PortalShell } from '../../components/PortalShell.tsx';
import { getPublishedPageBySlug, getPublishedPages } from '../../lib/cms.ts';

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

  let starterPage: Page | null = null;
  let pages: Page[] = [];

  try {
    [starterPage, pages] = await Promise.all([getPublishedPageBySlug('home'), getPublishedPages()]);
  } catch {
    // Allow initial static rendering or offline startup before CMS is running.
    starterPage = null;
    pages = [];
  }

  return <PortalShell locale={locale} starterPage={starterPage} pages={pages} />;
}
