'use client';

import type { News, Tenant } from '@repo/payload-types';
import { AppLink, ResponsiveMedia } from '@repo/ui';
import type React from 'react';
import { formatNewsDate, getNewsCategoryLabel, resolveNewsTenant } from '../lib/news.ts';
import { NewsRichText } from './NewsRichText.tsx';

export type NewsDetailViewProps = {
  article: News;
  backHref: string;
  backLabel: string;
  locale: string;
  tenant?: Tenant | null;
};

/**
 * Shared article detail view for both `/[locale]/newsroom/[tenant]/[slug]`
 * and `/[locale]/local-information/[country]/news/[slug]`.
 */
export function NewsDetailView({
  article,
  backHref,
  backLabel,
  locale,
  tenant,
}: NewsDetailViewProps): React.JSX.Element {
  const tenantInfo = resolveNewsTenant(tenant ?? article.tenant);
  const formattedDate = formatNewsDate(article.publishedAt, locale);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12">
      <div>
        <AppLink href={backHref} variant="inline">
          {backLabel}
        </AppLink>
      </div>

      <article className="flex flex-col gap-6">
        <header className="flex flex-col gap-4 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                tenantInfo.isGlobal
                  ? 'rounded bg-brand px-2.5 py-0.5 text-xs font-semibold text-brand-foreground'
                  : 'rounded border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand'
              }
            >
              {tenantInfo.badgeLabel}
            </span>
            <span className="rounded border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted">
              {getNewsCategoryLabel(article.category)}
            </span>
            {formattedDate ? (
              <time
                dateTime={article.publishedAt ?? undefined}
                className="text-xs font-medium text-ink-subtle"
              >
                {formattedDate}
              </time>
            ) : null}
          </div>

          <h1 className="text-3xl leading-tight font-bold tracking-tight text-ink">
            {article.title}
          </h1>

          {article.summary ? (
            <p className="text-lg leading-relaxed text-ink-muted">{article.summary}</p>
          ) : null}
        </header>

        {article.featuredImage && typeof article.featuredImage === 'object' ? (
          <ResponsiveMedia
            className="h-80"
            fallbackAlt={article.title}
            media={article.featuredImage}
            preferredSize="hero"
            priority
            showCaption
            sizes="(min-width: 1024px) 848px, 100vw"
            variant="hero"
          />
        ) : null}

        <NewsRichText content={article.content} />
      </article>
    </main>
  );
}
