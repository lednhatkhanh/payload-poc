'use client';

import type { News, Tenant } from '@repo/payload-types';
import {
  AppLink,
  BrandButton,
  FormSelectField,
  type FormSelectOption,
  ResponsiveMedia,
} from '@repo/ui';
import type React from 'react';
import { useState } from 'react';
import {
  formatNewsDate,
  getNewsCategoryLabel,
  NEWS_CATEGORY_OPTIONS,
  resolveNewsTenant,
} from '../lib/news.ts';

export type NewsroomViewProps = {
  articles: News[];
  locale: string;
  tenants?: Tenant[];
};

const ALL_VALUE = 'all';
const GLOBAL_VALUE = 'global';

/**
 * Unified Global + Local Newsroom view with accessible React Aria scope and category filters.
 */
export function NewsroomView({
  articles,
  locale,
  tenants = [],
}: NewsroomViewProps): React.JSX.Element {
  const [selectedScope, setSelectedScope] = useState<string>(ALL_VALUE);
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_VALUE);

  const countryTenants = tenants
    .filter((tenant) => !tenant.isGlobal && tenant.slug !== GLOBAL_VALUE)
    .sort((a, b) => a.name.localeCompare(b.name));

  const scopeOptions: FormSelectOption[] = [
    { value: ALL_VALUE, label: 'All Scopes (Global & Local)' },
    { value: GLOBAL_VALUE, label: 'Global' },
    ...countryTenants.map((tenant) => ({
      value: tenant.slug,
      label: tenant.name,
    })),
  ];

  const categoryOptions: FormSelectOption[] = [
    { value: ALL_VALUE, label: 'All Categories' },
    ...NEWS_CATEGORY_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
    })),
  ];

  const filteredArticles = articles.filter((article) => {
    const tenantInfo = resolveNewsTenant(article.tenant, tenants);
    const matchesScope =
      selectedScope === ALL_VALUE ||
      (selectedScope === GLOBAL_VALUE ? tenantInfo.isGlobal : tenantInfo.slug === selectedScope);
    const matchesCategory = selectedCategory === ALL_VALUE || article.category === selectedCategory;

    return matchesScope && matchesCategory;
  });

  const handleResetFilters = (): void => {
    setSelectedScope(ALL_VALUE);
    setSelectedCategory(ALL_VALUE);
  };

  const hasActiveFilters = selectedScope !== ALL_VALUE || selectedCategory !== ALL_VALUE;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-12">
      <section className="rounded-xl border border-brand-tint-border bg-brand-tint p-8">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">
          Unified Global &amp; Local Newsroom
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">Newsroom</h1>
        <p className="mt-3 max-w-2xl text-base text-ink-muted">
          Global press releases, sustainability milestones, service updates, and local customer
          advisories across every country portal in one feed.
        </p>
      </section>

      <section
        aria-label="Newsroom filters"
        className="flex flex-col gap-4 rounded-xl border border-border bg-surface-muted p-5 md:flex-row md:items-end"
      >
        <div className="min-w-56 flex-1">
          <FormSelectField
            label="Scope"
            options={scopeOptions}
            selectedKey={selectedScope}
            onSelectionChange={(key) => setSelectedScope(key === null ? ALL_VALUE : String(key))}
          />
        </div>
        <div className="min-w-56 flex-1">
          <FormSelectField
            label="Category"
            options={categoryOptions}
            selectedKey={selectedCategory}
            onSelectionChange={(key) => setSelectedCategory(key === null ? ALL_VALUE : String(key))}
          />
        </div>
        <div className="flex items-center justify-between gap-4 md:justify-end">
          <span className="text-xs font-medium text-ink-muted">
            {filteredArticles.length} {filteredArticles.length === 1 ? 'article' : 'articles'}
          </span>
          {hasActiveFilters && filteredArticles.length > 0 ? (
            <BrandButton variant="secondary" onPress={handleResetFilters}>
              Reset filters
            </BrandButton>
          ) : null}
        </div>
      </section>

      <section aria-label="Published news articles">
        {filteredArticles.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredArticles.map((article) => {
              const tenantInfo = resolveNewsTenant(article.tenant, tenants);
              const tenantSlug = tenantInfo.slug ?? GLOBAL_VALUE;
              const formattedDate = formatNewsDate(article.publishedAt, locale);
              const articleHref = `/${locale}/newsroom/${tenantSlug}/${article.slug}`;

              return (
                <article
                  key={article.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface"
                >
                  {article.featuredImage && typeof article.featuredImage === 'object' ? (
                    <ResponsiveMedia
                      className="h-44"
                      fallbackAlt={article.title}
                      media={article.featuredImage}
                      preferredSize="card"
                      sizes="(min-width: 1024px) 360px, (min-width: 768px) 50vw, 100vw"
                      variant="plain"
                    />
                  ) : null}
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          tenantInfo.isGlobal
                            ? 'rounded bg-brand px-2 py-0.5 text-xs font-semibold text-brand-foreground'
                            : 'rounded border border-brand-tint-border bg-brand-tint px-2 py-0.5 text-xs font-semibold text-brand'
                        }
                      >
                        {tenantInfo.badgeLabel}
                      </span>
                      <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-muted">
                        {getNewsCategoryLabel(article.category)}
                      </span>
                    </div>

                    <h2 className="text-lg leading-snug font-semibold text-ink">
                      <AppLink href={articleHref} variant="nav">
                        {article.title}
                      </AppLink>
                    </h2>

                    {article.summary ? (
                      <p className="flex-1 text-sm leading-relaxed text-ink-muted">
                        {article.summary}
                      </p>
                    ) : (
                      <div className="flex-1" />
                    )}

                    <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-ink-subtle">
                      {formattedDate ? (
                        <time dateTime={article.publishedAt ?? undefined}>{formattedDate}</time>
                      ) : (
                        <span>Published</span>
                      )}
                      <AppLink href={articleHref} variant="inline">
                        Read article
                      </AppLink>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface-muted px-6 py-12 text-center">
            <h2 className="text-lg font-semibold text-ink">No news articles match your filters</h2>
            <p className="max-w-md text-sm text-ink-muted">
              Try selecting another scope or category, or reset filters to view all published Global
              and Local updates.
            </p>
            {hasActiveFilters ? (
              <BrandButton variant="secondary" onPress={handleResetFilters}>
                Reset filters
              </BrandButton>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}
