'use client';

import type { Form, Navigation, News, Page, SiteSetting, Tenant } from '@repo/payload-types';
import { AppLink, ResponsiveMedia } from '@repo/ui';
import type React from 'react';
import { formatNewsDate, getNewsCategoryLabel } from '../lib/news.ts';
import { DynamicForm } from './DynamicForm.tsx';
import { PageBlocks, PageRichText } from './PageBlocks.tsx';

export type CountryPortalViewProps = {
  country: Tenant;
  forms?: Form[];
  homePage?: Page | null;
  locale: string;
  navigation?: Navigation | null;
  news?: News[];
  pages?: Page[];
  siteSettings?: SiteSetting | null;
};

const COUNTRY_PORTAL_MODULES = [
  {
    id: 'offices',
    title: 'Local Offices & Contacts',
    description: 'Regional customer service desks, documentation counters, and emergency lines.',
  },
  {
    id: 'advisories',
    title: 'Local News & Customer Advisories',
    description: 'Port congestion notices, customs circulars, and surcharge updates.',
  },
  {
    id: 'schedules',
    title: 'Schedules & Cut-offs',
    description: 'Export CY/SI closing times, terminal gates, and feeder connections.',
  },
  {
    id: 'tariffs',
    title: 'Local Charges & Tariffs',
    description: 'Terminal handling charges, demurrage, detention, and ePayment guides.',
  },
  {
    id: 'forms',
    title: 'Forms & Resources',
    description: 'Bill of Lading amendments, Dangerous Goods, and SOC application forms.',
  },
] as const;

/**
 * Country Local Information portal shell displaying tenant-isolated settings, navigation,
 * localized pages, and the 5 standard ONE Line local portal modules.
 */
export function CountryPortalView({
  country,
  forms = [],
  homePage,
  locale,
  navigation,
  news = [],
  pages = [],
  siteSettings,
}: CountryPortalViewProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const navItems = navigation?.items ?? [];
  const activeHomePage = homePage ?? pages.find((page) => page.slug === 'home') ?? null;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AppLink href={`${basePath}/local-information`} variant="inline">
          All Regions &amp; Countries
        </AppLink>
        <span className="rounded-md border border-border bg-surface-muted px-3 py-1 text-xs font-semibold text-ink-muted uppercase">
          Tenant: {country.slug} • Locale: {locale}
        </span>
      </div>

      <section className="rounded-xl border border-brand-tint-border bg-brand-tint p-8">
        <div className="flex flex-wrap items-center gap-2">
          {country.region ? (
            <span className="rounded bg-brand px-2 py-0.5 text-xs font-semibold text-brand-foreground uppercase">
              {country.region.replace('-', ' ')}
            </span>
          ) : null}
          {country.countryCode ? (
            <span className="rounded border border-brand-tint-border bg-surface px-2 py-0.5 text-xs font-semibold text-brand">
              {country.countryCode}
            </span>
          ) : null}
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">
          {siteSettings?.siteTitle ?? `ONE ${country.name} Local Portal`}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-ink-muted">
          {siteSettings?.tagline ??
            `Dedicated local shipping portal for ${country.name} (${country.slug}).`}
        </p>

        <dl className="mt-6 grid gap-4 border-t border-brand-tint-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-ink-subtle uppercase">Support Email</dt>
            <dd className="mt-1 font-medium text-ink">
              {siteSettings?.supportEmail ?? `${country.slug}.cs@one-poc.example`}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-ink-subtle uppercase">Support Phone</dt>
            <dd className="mt-1 font-medium text-ink">
              {siteSettings?.supportPhone ?? 'Configured per country in Site Settings'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-ink-subtle uppercase">Office Hours</dt>
            <dd className="mt-1 font-medium text-ink">
              {siteSettings?.officeHours ?? 'Mon–Fri 08:30–17:30 Local Time'}
            </dd>
          </div>
        </dl>

        {siteSettings?.heroImage && typeof siteSettings.heroImage === 'object' ? (
          <ResponsiveMedia
            className="h-64"
            figureClassName="mt-6"
            media={siteSettings.heroImage}
            preferredSize="hero"
            priority
            showCaption
            sizes="(min-width: 1280px) 1088px, 100vw"
            variant="hero-brand"
          />
        ) : null}
      </section>

      {navItems.length > 0 ? (
        <nav
          aria-label={`${country.name} portal navigation`}
          className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-muted p-4"
        >
          {navItems.map((item) => (
            <AppLink key={item.id ?? item.href} href={item.href} variant="action">
              {item.label}
            </AppLink>
          ))}
        </nav>
      ) : null}

      <PageBlocks blocks={activeHomePage?.layout} locale={locale} />

      <PageRichText content={activeHomePage?.content} locale={locale} />

      {pages.length > 0 ? (
        <section
          aria-label={`${country.name} published pages`}
          className="grid gap-4 md:grid-cols-2"
        >
          {pages.map((page) => {
            const pageHref =
              page.slug === 'home'
                ? `${basePath}/local-information/${country.slug}`
                : `${basePath}/local-information/${country.slug}/${page.slug}`;
            return (
              <article key={page.id} className="rounded-lg border border-border bg-surface p-6">
                <p className="text-xs font-semibold tracking-wide text-brand uppercase">
                  /{country.slug}/{page.slug}
                </p>
                <h2 className="mt-2 text-xl font-semibold text-ink">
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

      <section aria-label="Local portal modules" className="grid gap-4 md:grid-cols-3">
        {COUNTRY_PORTAL_MODULES.map((mod) => (
          <article
            key={mod.id}
            id={mod.id}
            className="rounded-lg border border-border bg-surface p-5"
          >
            <h2 className="text-base font-semibold text-ink">{mod.title}</h2>
            <p className="mt-2 text-sm text-ink-muted">{mod.description}</p>
          </article>
        ))}
      </section>

      <section aria-label={`${country.name} local news`} className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              {country.name} Local News &amp; Advisories
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Published notices and operational updates scoped strictly to {country.name}.
            </p>
          </div>
          <AppLink href={`${basePath}/newsroom`} variant="inline">
            View all newsroom
          </AppLink>
        </div>

        {news.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {news.map((article) => {
              const formattedDate = formatNewsDate(article.publishedAt, locale);
              const detailHref = `${basePath}/local-information/${country.slug}/news/${article.slug}`;

              return (
                <article
                  key={article.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded border border-brand-tint-border bg-brand-tint px-2 py-0.5 text-xs font-semibold text-brand">
                      {getNewsCategoryLabel(article.category)}
                    </span>
                    {formattedDate ? (
                      <time
                        dateTime={article.publishedAt ?? undefined}
                        className="text-xs text-ink-subtle"
                      >
                        {formattedDate}
                      </time>
                    ) : null}
                  </div>
                  <h3 className="text-base leading-snug font-semibold text-ink">
                    <AppLink href={detailHref} variant="nav">
                      {article.title}
                    </AppLink>
                  </h3>
                  {article.summary ? (
                    <p className="flex-1 text-sm text-ink-muted">{article.summary}</p>
                  ) : (
                    <div className="flex-1" />
                  )}
                  <AppLink href={detailHref} variant="inline">
                    Read advisory
                  </AppLink>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-surface-muted p-5 text-sm text-ink-muted">
            No local news articles published for {country.name} yet.
          </p>
        )}
      </section>

      {forms.length > 0 ? (
        <section aria-label={`${country.name} online forms`} className="flex flex-col gap-6">
          <h2 className="text-xl font-semibold text-ink">
            {country.name} Online Forms &amp; Inquiries
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            {forms.map((form) => (
              <DynamicForm key={form.id} form={form} locale={locale} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
