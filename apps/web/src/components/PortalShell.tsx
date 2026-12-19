'use client';

import type { Form, Navigation, Page, SiteSetting } from '@repo/payload-types';
import { AppLink, BrandButton, ResponsiveMedia } from '@repo/ui';
import type React from 'react';
import { DynamicForm } from './DynamicForm.tsx';
import { PageBlocks, PageRichText } from './PageBlocks.tsx';
import { PortalChrome } from './PortalChrome.tsx';

export type PortalShellProps = {
  forms?: Form[];
  locale: string;
  navigation?: Navigation | null;
  onQuickAction?: () => void;
  pages?: Page[];
  siteSettings?: SiteSetting | null;
  starterPage: Page | null;
};

/**
 * Light-themed ONE Line inspired shipping portal shell rendered across the Global storefront.
 */
export function PortalShell({
  forms = [],
  locale,
  navigation,
  onQuickAction,
  pages = [],
  siteSettings,
  starterPage,
}: PortalShellProps): React.JSX.Element {
  const basePath = `/${locale}`;

  return (
    <PortalChrome
      locale={locale}
      navigation={navigation}
      onQuickAction={onQuickAction}
      siteSettings={siteSettings}
    >
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-6 py-12">
        {siteSettings?.announcementBanner ? (
          <div className="rounded-lg border border-brand-tint-border bg-brand-tint px-4 py-3 text-sm font-medium text-ink">
            {siteSettings.announcementBanner}
          </div>
        ) : null}

        <section className="rounded-xl border border-brand-tint-border bg-brand-tint p-8">
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            Live CMS Document • Locale: {locale.toUpperCase()}
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">
            {starterPage ? starterPage.title : 'ONE Global Shipping Portal'}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-ink-muted">
            {starterPage?.summary
              ? starterPage.summary
              : 'No published starter page found in CMS yet. Create and publish a "home" page in Payload Admin to see live updates here.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <BrandButton variant="primary" onPress={onQuickAction}>
              Find Vessel Schedule
            </BrandButton>
            <AppLink href={`${basePath}/local-information`} variant="inline">
              Explore Local Information Portals
            </AppLink>
          </div>
          {siteSettings?.heroImage && typeof siteSettings.heroImage === 'object' ? (
            <ResponsiveMedia
              className="h-64"
              figureClassName="mt-6"
              media={siteSettings.heroImage}
              preferredSize="hero"
              priority
              showCaption
              sizes="(min-width: 1280px) 1088px, 100vw"
              variant="hero"
            />
          ) : null}
        </section>

        <PageBlocks blocks={starterPage?.layout} locale={locale} />

        <PageRichText content={starterPage?.content} locale={locale} />

        {pages.length > 0 ? (
          <section aria-label="Published CMS pages" className="grid gap-4 md:grid-cols-3">
            {pages.map((page) => {
              const pageHref = page.slug === 'home' ? basePath : `${basePath}/${page.slug}`;
              return (
                <article key={page.id} className="rounded-lg border border-border bg-surface p-5">
                  <p className="text-xs font-semibold tracking-wide text-brand uppercase">
                    /{page.slug}
                  </p>
                  <h2 className="mt-2 text-lg font-semibold text-ink">
                    <AppLink href={pageHref} variant="inline">
                      {page.title}
                    </AppLink>
                  </h2>
                  {page.summary ? (
                    <p className="mt-2 text-sm text-ink-muted">{page.summary}</p>
                  ) : null}
                </article>
              );
            })}
          </section>
        ) : null}

        {forms.length > 0 ? (
          <section aria-label="Global shipping forms" className="flex flex-col gap-6">
            <h2 className="text-xl font-semibold text-ink">Online Shipping Forms</h2>
            <div className="grid gap-6 md:grid-cols-2">
              {forms.map((form) => (
                <DynamicForm key={form.id} form={form} locale={locale} />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </PortalChrome>
  );
}
