'use client';

import type { Page, Tenant } from '@repo/payload-types';
import { AppLink } from '@repo/ui';
import type React from 'react';
import { PageBlocks, PageRichText } from './PageBlocks.tsx';

export type CmsPageViewProps = {
  country?: Tenant | null;
  locale: string;
  page: Page;
};

/**
 * Shared modular CMS page view used by both Global corporate subpages (`/[locale]/[...slug]`)
 * and Country Local Information subpages (`/[locale]/local-information/[country]/[...slug]`).
 */
export function CmsPageView({ country, locale, page }: CmsPageViewProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const tenantLabel = country ? `${country.slug} • ${country.name}` : 'Global Corporate';

  return (
    <main className="flex flex-1 flex-col">
      <section className="border-b border-border bg-navy text-on-dark">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-12 lg:py-16">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-on-dark-muted"
          >
            <AppLink href={basePath} variant="inline-dark">
              Home
            </AppLink>
            {country ? (
              <>
                <span aria-hidden="true">/</span>
                <AppLink href={`${basePath}/local-information`} variant="inline-dark">
                  Local Information
                </AppLink>
                <span aria-hidden="true">/</span>
                <AppLink
                  href={`${basePath}/local-information/${country.slug}`}
                  variant="inline-dark"
                >
                  {country.name}
                </AppLink>
              </>
            ) : null}
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-on-dark">
              {page.title}
            </span>
          </nav>

          <header className="flex max-w-3xl flex-col gap-3">
            <p className="w-fit rounded-full border border-border-on-dark bg-navy-elevated px-3 py-1 text-xs font-semibold tracking-wider text-on-dark uppercase">
              {tenantLabel} • Locale: {locale.toUpperCase()}
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-on-dark sm:text-4xl">
              {page.title}
            </h1>
            {page.summary ? (
              <p className="text-base leading-relaxed text-on-dark-muted">{page.summary}</p>
            ) : null}
          </header>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-12 px-6 py-12">
        <PageBlocks blocks={page.layout} locale={locale} />

        <PageRichText content={page.content} locale={locale} />
      </div>
    </main>
  );
}
