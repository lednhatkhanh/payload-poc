'use client';

import type {
  Form,
  HeroBlock,
  Navigation,
  News,
  Page,
  SiteSetting,
  Tenant,
} from '@repo/payload-types';
import {
  AppLink,
  IconArrowLeft,
  IconArrowRight,
  IconBuilding,
  IconCalendar,
  IconClock,
  IconFileText,
  IconMail,
  IconNewspaper,
  IconPhone,
  IconReceipt,
  ResponsiveMedia,
} from '@repo/ui';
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
    icon: IconBuilding,
  },
  {
    id: 'advisories',
    title: 'Local News & Customer Advisories',
    description: 'Port congestion notices, customs circulars, and surcharge updates.',
    icon: IconNewspaper,
  },
  {
    id: 'schedules',
    title: 'Schedules & Cut-offs',
    description: 'Export CY/SI closing times, terminal gates, and feeder connections.',
    icon: IconCalendar,
  },
  {
    id: 'tariffs',
    title: 'Local Charges & Tariffs',
    description: 'Terminal handling charges, demurrage, detention, and ePayment guides.',
    icon: IconReceipt,
  },
  {
    id: 'forms',
    title: 'Forms & Resources',
    description: 'Bill of Lading amendments, Dangerous Goods, and SOC application forms.',
    icon: IconFileText,
  },
] as const;

/**
 * Country Local Information portal shell displaying tenant-isolated settings, hero terminal
 * photography, contact bar, localized pages, news, and the 5 standard local portal modules.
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

  const rawLayout = activeHomePage?.layout ?? [];
  const leadingHero: HeroBlock | null =
    rawLayout.length > 0 && rawLayout[0]?.blockType === 'hero' ? rawLayout[0] : null;
  const remainingBlocks = leadingHero ? rawLayout.slice(1) : rawLayout;

  const heroMedia =
    siteSettings?.heroImage && typeof siteSettings.heroImage === 'object'
      ? siteSettings.heroImage
      : leadingHero?.media && typeof leadingHero.media === 'object'
        ? leadingHero.media
        : null;

  return (
    <main className="flex flex-1 flex-col">
      {/* Full-bleed Country Port Terminal Hero */}
      <section className="relative hero-compact-min-h overflow-hidden bg-navy text-on-dark">
        {heroMedia ? (
          <div className="absolute inset-0">
            <ResponsiveMedia
              className="h-full w-full"
              figureClassName="h-full w-full"
              media={heroMedia}
              preferredSize="hero"
              priority
              showCaption={false}
              sizes="100vw"
              variant="hero-bleed"
            />
          </div>
        ) : (
          // oxlint-disable-next-line nextjs/no-img-element -- Static decorative real maritime fallback photo
          <img
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center"
            decoding="sync"
            fetchPriority="high"
            src="/images/hero-global-fleet.jpg"
          />
        )}

        <div aria-hidden="true" className="absolute inset-0 hero-scrim" />

        <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-6 pt-8 pb-20 lg:pt-10 lg:pb-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <AppLink href={`${basePath}/local-information`} variant="inline-dark">
              <IconArrowLeft className="h-4 w-4" />
              All Regions &amp; Countries
            </AppLink>
            <span className="rounded-full border border-border-on-dark bg-glass-dark px-3 py-1 text-xs font-semibold text-on-dark uppercase backdrop-blur-sm">
              Tenant: {country.slug} • Locale: {locale}
            </span>
          </div>

          <div className="max-w-2xl pt-2">
            <div className="flex flex-wrap items-center gap-2">
              {country.region ? (
                <span className="rounded-md bg-brand px-2.5 py-0.5 text-xs font-bold tracking-wider text-brand-foreground uppercase">
                  {country.region.replace('-', ' ')}
                </span>
              ) : null}
              {country.countryCode ? (
                <span className="rounded-md border border-border-on-dark bg-glass-dark px-2.5 py-0.5 font-mono text-xs font-bold text-on-dark backdrop-blur-sm">
                  {country.countryCode}
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-on-dark sm:text-5xl">
              {siteSettings?.siteTitle ?? `ONE ${country.name} Local Portal`}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-on-dark-muted">
              {siteSettings?.tagline ??
                leadingHero?.subheading ??
                `Dedicated local shipping portal for ${country.name} (${country.slug}).`}
            </p>
            {heroMedia?.caption ? (
              <p className="mt-3 text-xs font-medium text-on-dark-muted">{heroMedia.caption}</p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Docked Support Contact Bar */}
      <section
        aria-label="Local support contacts"
        className="relative z-10 mx-auto -mt-12 w-full max-w-7xl px-6"
      >
        <dl className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface card-elevated-hover sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-start gap-3.5 p-5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
              <IconMail className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Support Email
              </dt>
              <dd className="mt-1 truncate text-sm font-semibold text-ink">
                {siteSettings?.supportEmail ?? `${country.slug}.cs@one-poc.example`}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3.5 p-5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
              <IconPhone className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Support Phone
              </dt>
              <dd className="mt-1 text-sm font-semibold text-ink tabular-nums">
                {siteSettings?.supportPhone ?? 'Configured per country in Site Settings'}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3.5 p-5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
              <IconClock className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Office Hours
              </dt>
              <dd className="mt-1 text-sm font-semibold text-ink">
                {siteSettings?.officeHours ?? 'Mon–Fri 08:30–17:30 Local Time'}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-6 py-12">
        {navItems.length > 0 ? (
          <nav
            aria-label={`${country.name} portal navigation`}
            className="flex flex-wrap items-center gap-2.5"
          >
            {navItems.map((item) => (
              <AppLink key={item.id ?? item.href} href={item.href} variant="pill">
                {item.label}
              </AppLink>
            ))}
          </nav>
        ) : null}

        <PageBlocks blocks={remainingBlocks} locale={locale} />

        <PageRichText content={activeHomePage?.content} locale={locale} />

        {pages.length > 0 ? (
          <section aria-label={`${country.name} published pages`} className="flex flex-col gap-5">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                Local Guides
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                {country.name} Portal Pages
              </h2>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {pages.map((page) => {
                const pageHref =
                  page.slug === 'home'
                    ? `${basePath}/local-information/${country.slug}`
                    : `${basePath}/local-information/${country.slug}/${page.slug}`;
                return (
                  <article
                    key={page.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-6 card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
                  >
                    <div>
                      <p className="w-fit rounded-md bg-brand-tint px-2.5 py-0.5 font-mono text-xs font-semibold text-brand uppercase">
                        /{country.slug}/{page.slug}
                      </p>
                      <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-ink">
                        <AppLink href={pageHref} variant="inline">
                          {page.title}
                        </AppLink>
                      </h2>
                      {page.summary ? (
                        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                          {page.summary}
                        </p>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        <section aria-label="Local portal modules" className="flex flex-col gap-5">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">
              Standardized Capabilities
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
              Local Information Modules
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {COUNTRY_PORTAL_MODULES.map((mod) => {
              const ModuleIcon = mod.icon;
              return (
                <article
                  key={mod.id}
                  id={mod.id}
                  className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 card-elevated"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-on-dark">
                    <ModuleIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-ink">{mod.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-ink-muted">{mod.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-label={`${country.name} local news`} className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                Local Updates
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                {country.name} Local News &amp; Advisories
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Published notices and operational updates scoped strictly to {country.name}.
              </p>
            </div>
            <AppLink href={`${basePath}/newsroom`} variant="inline">
              View all newsroom
              <IconArrowRight className="h-3.5 w-3.5" />
            </AppLink>
          </div>

          {news.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {news.map((article) => {
                const formattedDate = formatNewsDate(article.publishedAt, locale);
                const detailHref = `${basePath}/local-information/${country.slug}/news/${article.slug}`;

                return (
                  <article
                    key={article.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
                  >
                    {article.featuredImage && typeof article.featuredImage === 'object' ? (
                      <div className="aspect-video overflow-hidden bg-surface-subtle">
                        <ResponsiveMedia
                          className="h-full w-full"
                          fallbackAlt={article.title}
                          media={article.featuredImage}
                          preferredSize="card"
                          sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                          variant="plain"
                        />
                      </div>
                    ) : null}
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                          {getNewsCategoryLabel(article.category)}
                        </span>
                        {formattedDate ? (
                          <time
                            dateTime={article.publishedAt ?? undefined}
                            className="text-xs font-medium text-ink-subtle tabular-nums"
                          >
                            {formattedDate}
                          </time>
                        ) : null}
                      </div>
                      <h3 className="font-display text-base leading-snug font-bold text-ink">
                        <AppLink href={detailHref} variant="nav">
                          {article.title}
                        </AppLink>
                      </h3>
                      {article.summary ? (
                        <p className="flex-1 text-sm leading-relaxed text-ink-muted">
                          {article.summary}
                        </p>
                      ) : (
                        <div className="flex-1" />
                      )}
                      <div className="border-t border-border pt-3">
                        <AppLink href={detailHref} variant="inline">
                          Read advisory
                          <IconArrowRight className="h-3.5 w-3.5" />
                        </AppLink>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl border border-border bg-surface p-6 text-sm text-ink-muted card-elevated">
              No local news articles published for {country.name} yet.
            </p>
          )}
        </section>
      </div>

      {forms.length > 0 ? (
        <section
          aria-label={`${country.name} online forms`}
          className="border-t border-border bg-surface-subtle py-14"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                Local Requests
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                {country.name} Online Forms &amp; Inquiries
              </h2>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              {forms.map((form) => (
                <DynamicForm key={form.id} form={form} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
