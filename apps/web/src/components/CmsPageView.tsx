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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-6 py-12">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted"
      >
        <AppLink href={basePath} variant="inline">
          Home
        </AppLink>
        {country ? (
          <>
            <span aria-hidden="true">/</span>
            <AppLink href={`${basePath}/local-information`} variant="inline">
              Local Information
            </AppLink>
            <span aria-hidden="true">/</span>
            <AppLink href={`${basePath}/local-information/${country.slug}`} variant="inline">
              {country.name}
            </AppLink>
          </>
        ) : null}
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="text-ink">
          {page.title}
        </span>
      </nav>

      <header className="flex flex-col gap-3 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">
          {tenantLabel} • Locale: {locale.toUpperCase()}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-ink">{page.title}</h1>
        {page.summary ? <p className="max-w-3xl text-base text-ink-muted">{page.summary}</p> : null}
      </header>

      <PageBlocks blocks={page.layout} locale={locale} />

      <PageRichText content={page.content} locale={locale} />
    </main>
  );
}
