'use client';

import type { News, Tenant } from '@repo/payload-types';
import {
  AppLink,
  BrandButton,
  FormSelectField,
  type FormSelectOption,
  IconArrowRight,
  IconNewspaper,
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
 * Unified Global + Local Newsroom view with maritime editorial banner,
 * featured lead story split card, and accessible React Aria filters.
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
  const featuredArticle =
    !hasActiveFilters && filteredArticles.length > 0 ? filteredArticles[0] : null;
  const gridArticles = featuredArticle ? filteredArticles.slice(1) : filteredArticles;

  return (
    <main className="flex flex-1 flex-col">
      {/* Full-bleed Maritime Newsroom Banner */}
      <section className="relative hero-compact-min-h overflow-hidden bg-navy text-on-dark">
        {/* oxlint-disable-next-line nextjs/no-img-element -- Decorative real ONE vessel editorial photograph */}
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center"
          decoding="sync"
          fetchPriority="high"
          src="/images/hero-newsroom.jpg"
        />
        <div aria-hidden="true" className="absolute inset-0 hero-scrim" />

        <div className="relative mx-auto flex max-w-7xl flex-col justify-center px-6 pt-14 pb-20 lg:pt-18 lg:pb-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-border-on-dark bg-glass-dark px-3.5 py-1 text-xs font-semibold tracking-wider text-on-dark uppercase backdrop-blur-sm">
              <IconNewspaper className="h-3.5 w-3.5" tone="brand-light" />
              Unified Global &amp; Local Newsroom
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-on-dark sm:text-5xl">
              Newsroom
            </h1>
            <p className="mt-3 text-base leading-relaxed text-on-dark-muted">
              Global press releases, sustainability milestones, service updates, and local customer
              advisories across every country portal in one feed.
            </p>
          </div>
        </div>
      </section>

      {/* Elevated Filter Toolbar */}
      <section
        aria-label="Newsroom filters"
        className="relative z-10 mx-auto -mt-10 w-full max-w-7xl px-6"
      >
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 card-elevated-hover md:flex-row md:items-end">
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
              onSelectionChange={(key) =>
                setSelectedCategory(key === null ? ALL_VALUE : String(key))
              }
            />
          </div>
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <span className="rounded-full bg-surface-muted px-3.5 py-2 text-xs font-semibold text-ink-muted tabular-nums">
              {filteredArticles.length} {filteredArticles.length === 1 ? 'article' : 'articles'}
            </span>
            {hasActiveFilters && filteredArticles.length > 0 ? (
              <BrandButton variant="secondary" onPress={handleResetFilters}>
                Reset filters
              </BrandButton>
            ) : null}
          </div>
        </div>
      </section>

      {/* Published News Feed */}
      <section
        aria-label="Published news articles"
        className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-12"
      >
        {filteredArticles.length > 0 ? (
          <>
            {featuredArticle
              ? (() => {
                  const tenantInfo = resolveNewsTenant(featuredArticle.tenant, tenants);
                  const tenantSlug = tenantInfo.slug ?? GLOBAL_VALUE;
                  const formattedDate = formatNewsDate(featuredArticle.publishedAt, locale);
                  const articleHref = `/${locale}/newsroom/${tenantSlug}/${featuredArticle.slug}`;
                  const hasImage = Boolean(
                    featuredArticle.featuredImage &&
                    typeof featuredArticle.featuredImage === 'object',
                  );

                  return (
                    <article className="group grid overflow-hidden rounded-2xl border border-border bg-surface card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover lg:grid-cols-12">
                      <div className="relative min-h-64 overflow-hidden bg-navy lg:col-span-7">
                        {hasImage &&
                        featuredArticle.featuredImage &&
                        typeof featuredArticle.featuredImage === 'object' ? (
                          <ResponsiveMedia
                            className="h-full w-full"
                            fallbackAlt={featuredArticle.title}
                            media={featuredArticle.featuredImage}
                            preferredSize="hero"
                            priority
                            sizes="(min-width: 1024px) 720px, 100vw"
                            variant="card-zoom"
                          />
                        ) : (
                          // oxlint-disable-next-line nextjs/no-img-element -- Decorative maritime editorial fallback image
                          <img
                            alt=""
                            aria-hidden="true"
                            className="h-full w-full object-cover object-center"
                            src="/images/fallback-service-1.jpg"
                          />
                        )}
                      </div>

                      <div className="flex flex-col justify-center gap-4 p-7 lg:col-span-5 lg:p-10">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={
                              tenantInfo.isGlobal
                                ? 'rounded-md bg-brand px-2.5 py-0.5 text-xs font-bold text-brand-foreground'
                                : 'rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand'
                            }
                          >
                            {tenantInfo.badgeLabel}
                          </span>
                          <span className="rounded-md border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                            {getNewsCategoryLabel(featuredArticle.category)}
                          </span>
                        </div>

                        <h2 className="font-display text-2xl leading-tight font-bold tracking-tight text-ink sm:text-3xl">
                          <AppLink href={articleHref} variant="nav">
                            {featuredArticle.title}
                          </AppLink>
                        </h2>

                        {featuredArticle.summary ? (
                          <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                            {featuredArticle.summary}
                          </p>
                        ) : null}

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-ink-subtle">
                          {formattedDate ? (
                            <time
                              dateTime={featuredArticle.publishedAt ?? undefined}
                              className="font-medium tabular-nums"
                            >
                              {formattedDate}
                            </time>
                          ) : (
                            <span>Published</span>
                          )}
                          <AppLink href={articleHref} variant="inline">
                            Read article
                            <IconArrowRight className="h-3.5 w-3.5" />
                          </AppLink>
                        </div>
                      </div>
                    </article>
                  );
                })()
              : null}

            {gridArticles.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {gridArticles.map((article) => {
                  const tenantInfo = resolveNewsTenant(article.tenant, tenants);
                  const tenantSlug = tenantInfo.slug ?? GLOBAL_VALUE;
                  const formattedDate = formatNewsDate(article.publishedAt, locale);
                  const articleHref = `/${locale}/newsroom/${tenantSlug}/${article.slug}`;

                  return (
                    <article
                      key={article.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
                    >
                      {article.featuredImage && typeof article.featuredImage === 'object' ? (
                        <div className="aspect-video overflow-hidden bg-surface-subtle">
                          <ResponsiveMedia
                            className="h-full w-full"
                            fallbackAlt={article.title}
                            media={article.featuredImage}
                            preferredSize="card"
                            sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                            variant="card-zoom"
                          />
                        </div>
                      ) : null}
                      <div className="flex flex-1 flex-col gap-3 p-6">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={
                              tenantInfo.isGlobal
                                ? 'rounded-md bg-brand px-2.5 py-0.5 text-xs font-bold text-brand-foreground'
                                : 'rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand'
                            }
                          >
                            {tenantInfo.badgeLabel}
                          </span>
                          <span className="rounded-md border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                            {getNewsCategoryLabel(article.category)}
                          </span>
                        </div>

                        <h2 className="font-display text-lg leading-snug font-bold text-ink">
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

                        <div className="flex items-center justify-between border-t border-border pt-3.5 text-xs text-ink-subtle">
                          {formattedDate ? (
                            <time
                              dateTime={article.publishedAt ?? undefined}
                              className="tabular-nums"
                            >
                              {formattedDate}
                            </time>
                          ) : (
                            <span>Published</span>
                          )}
                          <AppLink href={articleHref} variant="inline">
                            Read article
                            <IconArrowRight className="h-3.5 w-3.5" />
                          </AppLink>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface px-6 py-16 text-center card-elevated">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-brand">
              <IconNewspaper className="h-6 w-6" />
            </span>
            <h2 className="font-display text-lg font-bold text-ink">
              No news articles match your filters
            </h2>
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
