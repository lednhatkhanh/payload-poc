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
  AccordionGroup,
  AccordionItem,
  AppLink,
  BrandButton,
  cn,
  IconArrowLeft,
  IconArrowRight,
  IconBuilding,
  IconCalendar,
  IconClock,
  IconCompass,
  IconFileText,
  IconGlobe,
  IconMail,
  IconNewspaper,
  IconPhone,
  IconReceipt,
  IconShip,
  PortalTab,
  PortalTabList,
  PortalTabPanel,
  PortalTabPanels,
  PortalTabs,
  ResponsiveMedia,
} from '@repo/ui';
import type React from 'react';
import { useState } from 'react';
import {
  buildDemurrageAccordions,
  buildDepartmentContacts,
  buildExportProcedureAccordions,
  buildExportScheduleAccordions,
  buildImportAccordions,
  buildImportContactRows,
  buildLocalChargesPaymentAccordions,
  buildLocalSolutionsData,
  buildResourcesData,
  LOCAL_PORTAL_TABS,
  type LocalPortalTabKey,
  isLocalPortalTab,
} from '../lib/localPortal.ts';
import { formatNewsDate, getNewsCategoryLabel } from '../lib/news.ts';
import { DynamicForm } from './DynamicForm.tsx';
import { PageBlocks, PageRichText } from './PageBlocks.tsx';

export type CountryPortalViewProps = {
  country: Tenant;
  forms?: Form[];
  globalNews?: News[];
  homePage?: Page | null;
  initialTab?: LocalPortalTabKey;
  locale: string;
  navigation?: Navigation | null;
  news?: News[];
  pages?: Page[];
  siteSettings?: SiteSetting | null;
};

type NewsScopeFilter = 'all' | 'local' | 'global';

type CombinedNewsItem = {
  article: News;
  href: string;
  isGlobal: boolean;
};

function mergeLocalAndGlobalNews(
  localNews: News[],
  globalNews: News[],
  locale: string,
  countrySlug: string,
): {
  all: CombinedNewsItem[];
  globalOnly: CombinedNewsItem[];
  localOnly: CombinedNewsItem[];
} {
  const seenIds = new Set<number>();
  const localOnly: CombinedNewsItem[] = [];
  const globalOnly: CombinedNewsItem[] = [];

  for (const article of localNews) {
    if (seenIds.has(article.id)) {
      continue;
    }
    seenIds.add(article.id);
    localOnly.push({
      article,
      href: `/${locale}/local-information/${countrySlug}/news/${article.slug}`,
      isGlobal: false,
    });
  }

  for (const article of globalNews) {
    if (seenIds.has(article.id)) {
      continue;
    }
    seenIds.add(article.id);
    globalOnly.push({
      article,
      href: `/${locale}/newsroom/global/${article.slug}`,
      isGlobal: true,
    });
  }

  const all = [...localOnly, ...globalOnly].sort((a, b) => {
    const aTime = a.article.publishedAt ? new Date(a.article.publishedAt).getTime() : 0;
    const bTime = b.article.publishedAt ? new Date(b.article.publishedAt).getTime() : 0;
    return bTime - aTime;
  });

  return { all, globalOnly, localOnly };
}

/**
 * Redesigned 6-tab Country Local Information portal matching ONE's local portal structure
 * (`Overview`, `Import`, `Export`, `Local Charges`, `Local Solutions`, `Resources`) while
 * surfacing both country-specific local news and global corporate news.
 */
export function CountryPortalView({
  country,
  forms = [],
  globalNews = [],
  homePage,
  initialTab = 'overview',
  locale,
  navigation,
  news = [],
  pages = [],
  siteSettings,
}: CountryPortalViewProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const navItems = navigation?.items ?? [];
  const activeHomePage = homePage ?? pages.find((page) => page.slug === 'home') ?? null;

  const [activeTab, setActiveTab] = useState<LocalPortalTabKey>(initialTab);
  const [newsScope, setNewsScope] = useState<NewsScopeFilter>('all');
  const [contactsView, setContactsView] = useState<'offices' | 'departments'>('offices');
  const [exportView, setExportView] = useState<'schedules' | 'procedures'>('schedules');
  const [chargesView, setChargesView] = useState<'tariffs' | 'demurrage'>('tariffs');
  const [solutionsView, setSolutionsView] = useState<'local' | 'digital'>('local');
  const [resourcesView, setResourcesView] = useState<'forms' | 'guides' | 'links'>('forms');

  const rawLayout = activeHomePage?.layout ?? [];
  const leadingHero: HeroBlock | null =
    rawLayout.length > 0 && rawLayout[0]?.blockType === 'hero' ? rawLayout[0] : null;
  const bodyBlocks = leadingHero ? rawLayout.slice(1) : rawLayout;

  const advisoryBlocks = bodyBlocks.filter((block) => block.blockType === 'advisoryBanner');
  const officeBlocks = bodyBlocks.filter((block) => block.blockType === 'localOffices');
  const scheduleBlocks = bodyBlocks.filter((block) => block.blockType === 'schedulesCutoffs');
  const tariffBlocks = bodyBlocks.filter((block) => block.blockType === 'localChargesTariffs');
  const editorialBlocks = bodyBlocks.filter(
    (block) =>
      block.blockType !== 'advisoryBanner' &&
      block.blockType !== 'localOffices' &&
      block.blockType !== 'schedulesCutoffs' &&
      block.blockType !== 'localChargesTariffs',
  );

  const heroMedia =
    siteSettings?.heroImage && typeof siteSettings.heroImage === 'object'
      ? siteSettings.heroImage
      : leadingHero?.media && typeof leadingHero.media === 'object'
        ? leadingHero.media
        : null;

  const portalContext = {
    countryName: country.name,
    countrySlug: country.slug,
    officeHours: siteSettings?.officeHours ?? 'Mon–Fri 08:30–17:30 Local Time',
    supportEmail: siteSettings?.supportEmail ?? `${country.slug}.cs@one-poc.example`,
    supportPhone: siteSettings?.supportPhone ?? 'Configured per country in Site Settings',
  };

  const departmentContacts = buildDepartmentContacts(portalContext);
  const importContactRows = buildImportContactRows(portalContext);
  const importAccordions = buildImportAccordions(portalContext);
  const exportScheduleAccordions = buildExportScheduleAccordions(portalContext);
  const exportProcedureAccordions = buildExportProcedureAccordions(portalContext);
  const paymentAccordions = buildLocalChargesPaymentAccordions(portalContext);
  const demurrageAccordions = buildDemurrageAccordions(portalContext);
  const localSolutionsData = buildLocalSolutionsData(portalContext);
  const resourcesData = buildResourcesData(portalContext);

  const mergedNews = mergeLocalAndGlobalNews(news, globalNews, locale, country.slug);
  const visibleNews =
    newsScope === 'local'
      ? mergedNews.localOnly
      : newsScope === 'global'
        ? mergedNews.globalOnly
        : mergedNews.all;

  const overviewPromos = [
    {
      badge: 'Newsroom',
      title: 'Discover More with ONE',
      description: 'Global announcements, sustainability milestones, and service network updates.',
      ctaLabel: 'Open Newsroom',
      href: `${basePath}/newsroom`,
      icon: IconGlobe,
    },
    {
      badge: 'Schedules',
      title: 'Service Routes & Cut-offs',
      description: `Check weekly outbound sailings, CY/SI closing windows, and ${country.name} terminal info.`,
      ctaLabel: 'View Export Schedules',
      onPress: () => setActiveTab('export'),
      icon: IconShip,
    },
    {
      badge: 'Sales',
      title: 'Contact Our Sales Team',
      description: 'Request freight quotations, special cargo reviews, or corridor pricing.',
      ctaLabel: 'Contact Sales',
      href: `${basePath}/contact-us/contact-our-sales-team`,
      icon: IconMail,
    },
  ] as const;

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

        <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-6 pt-8 pb-24 lg:pt-10 lg:pb-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <AppLink href={`${basePath}/local-information`} variant="inline-dark">
              <IconArrowLeft className="h-4 w-4" />
              All Regions &amp; Countries
            </AppLink>
            <span className="rounded-full border border-border-on-dark bg-glass-dark px-3 py-1 text-xs font-semibold text-on-dark uppercase backdrop-blur-sm">
              Tenant: {country.slug} • Locale: {locale}
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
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
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-on-dark-muted">
                {siteSettings?.tagline ??
                  leadingHero?.subheading ??
                  `Dedicated local shipping portal for ${country.name} (${country.slug}).`}
              </p>
              {heroMedia?.caption ? (
                <p className="mt-3 text-xs font-medium text-on-dark-muted">{heroMedia.caption}</p>
              ) : null}
            </div>

            {/* Compact Quick-Action Card */}
            <div className="rounded-2xl border border-border-on-dark bg-glass-dark p-4 backdrop-blur-md lg:col-span-5">
              <p className="text-xs font-semibold tracking-wider text-on-dark-muted uppercase">
                Quick Actions — {country.name}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <BrandButton
                  size="sm"
                  variant="hero-outline"
                  onPress={() => setActiveTab('export')}
                >
                  <IconCalendar className="h-3.5 w-3.5" />
                  Schedules
                </BrandButton>
                <BrandButton
                  size="sm"
                  variant="hero-outline"
                  onPress={() => setActiveTab('local-charges')}
                >
                  <IconReceipt className="h-3.5 w-3.5" />
                  Tariffs
                </BrandButton>
                <BrandButton
                  size="sm"
                  variant="hero-outline"
                  onPress={() => setActiveTab('resources')}
                >
                  <IconFileText className="h-3.5 w-3.5" />
                  Online Forms
                </BrandButton>
                <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="cta-sm">
                  Contact Sales
                </AppLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Docked Support Contact Bar */}
      <section
        aria-label="Local support contacts"
        className="relative z-10 mx-auto -mt-14 w-full max-w-7xl px-6"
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
                {portalContext.supportEmail}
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
                {portalContext.supportPhone}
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
              <dd className="mt-1 text-sm font-semibold text-ink">{portalContext.officeHours}</dd>
            </div>
          </div>
        </dl>
      </section>

      {/* 6-Tab Local Information Workspace */}
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-10">
        <PortalTabs
          selectedKey={activeTab}
          onSelectionChange={(key) => {
            const nextKey = String(key);
            if (isLocalPortalTab(nextKey)) {
              setActiveTab(nextKey);
            }
          }}
        >
          <PortalTabList
            aria-label={`${country.name} local portal sections`}
            className="justify-start sm:justify-between"
            variant="pill"
          >
            {LOCAL_PORTAL_TABS.map((tab) => (
              <PortalTab key={tab.key} id={tab.key} variant="pill">
                {tab.label}
              </PortalTab>
            ))}
          </PortalTabList>

          <PortalTabPanels>
            {/* Tab 1: Overview */}
            <PortalTabPanel id="overview">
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

              {advisoryBlocks.length > 0 ? (
                <PageBlocks blocks={advisoryBlocks} locale={locale} />
              ) : null}

              {/* 3-Card Overview Highlights */}
              <section aria-label="Overview highlights" className="flex flex-col gap-5">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    At a Glance
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Overview
                  </h2>
                </div>
                <div className="grid gap-5 md:grid-cols-3">
                  {overviewPromos.map((promo) => {
                    const PromoIcon = promo.icon;
                    return (
                      <article
                        key={promo.title}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-6 card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
                      >
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-on-dark">
                              <PromoIcon className="h-5 w-5" />
                            </span>
                            <span className="rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                              {promo.badge}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold tracking-tight text-ink">
                            {promo.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-ink-muted">
                            {promo.description}
                          </p>
                        </div>
                        <div className="border-t border-border pt-3">
                          {'href' in promo ? (
                            <AppLink href={promo.href} variant="inline">
                              {promo.ctaLabel}
                              <IconArrowRight className="h-3.5 w-3.5" />
                            </AppLink>
                          ) : (
                            <BrandButton size="sm" variant="secondary" onPress={promo.onPress}>
                              {promo.ctaLabel}
                              <IconArrowRight className="h-3.5 w-3.5" />
                            </BrandButton>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Combined Local & Global News & Advisories */}
              <section
                aria-label={`${country.name} local news and global news`}
                className="flex flex-col gap-6"
              >
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                      Updates &amp; Bulletins
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                      {country.name} Local &amp; Global News
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      Operational notices scoped to {country.name} alongside global corporate news
                      and advisories.
                    </p>
                  </div>
                  <AppLink href={`${basePath}/newsroom`} variant="inline">
                    View all newsroom
                    <IconArrowRight className="h-3.5 w-3.5" />
                  </AppLink>
                </div>

                {/* News Scope Filter Pills */}
                <fieldset
                  aria-label="Filter news scope"
                  className="m-0 flex flex-wrap items-center gap-2 border-0 p-0"
                >
                  {(
                    [
                      { key: 'all', label: `All News (${mergedNews.all.length})` },
                      {
                        key: 'local',
                        label: `${country.name} Local (${mergedNews.localOnly.length})`,
                      },
                      { key: 'global', label: `Global (${mergedNews.globalOnly.length})` },
                    ] as const
                  ).map((filter) => {
                    const isActive = newsScope === filter.key;
                    return (
                      <button
                        key={filter.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setNewsScope(filter.key)}
                        className={cn(
                          'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          isActive
                            ? 'bg-brand text-brand-foreground shadow-xs'
                            : 'border border-border bg-surface text-ink-muted hover:border-brand hover:text-brand',
                        )}
                      >
                        {filter.label}
                      </button>
                    );
                  })}
                </fieldset>

                {visibleNews.length > 0 ? (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {visibleNews.map((item) => {
                      const { article, href, isGlobal } = item;
                      const formattedDate = formatNewsDate(article.publishedAt, locale);

                      return (
                        <article
                          key={`${isGlobal ? 'global' : 'local'}-${article.id}`}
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
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    'rounded-md px-2.5 py-0.5 text-xs font-bold',
                                    isGlobal
                                      ? 'bg-brand text-brand-foreground'
                                      : 'border border-brand-tint-border bg-brand-tint text-brand',
                                  )}
                                >
                                  {isGlobal ? 'Global' : country.name}
                                </span>
                                <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-muted">
                                  {getNewsCategoryLabel(article.category)}
                                </span>
                              </div>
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
                              <AppLink href={href} variant="nav">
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
                              <AppLink href={href} variant="inline">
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
                    {newsScope === 'global'
                      ? 'No global news articles published yet.'
                      : `No local news articles published for ${country.name} yet.`}
                  </p>
                )}
              </section>

              {/* Local Contacts with Segmented Toggle */}
              <section aria-label="Local contacts" className="flex flex-col gap-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                      Regional Presence
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                      Local Contacts
                    </h2>
                  </div>

                  <fieldset
                    aria-label="Local contacts view"
                    className="m-0 inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted p-1"
                  >
                    {(
                      [
                        { key: 'offices', label: 'Office List' },
                        { key: 'departments', label: 'Department Contacts' },
                      ] as const
                    ).map((option) => {
                      const isActive = contactsView === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setContactsView(option.key)}
                          className={cn(
                            'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                            isActive
                              ? 'bg-navy text-on-dark shadow-xs'
                              : 'text-ink-muted hover:text-ink',
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </fieldset>
                </div>

                {contactsView === 'offices' ? (
                  officeBlocks.length > 0 ? (
                    <PageBlocks blocks={officeBlocks} locale={locale} />
                  ) : (
                    <article className="flex flex-col gap-3 rounded-2xl border border-t-4 border-border border-t-brand bg-surface p-6 card-elevated md:max-w-xl">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-tint text-brand">
                          <IconBuilding className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-display text-lg font-bold text-ink">
                            {country.name} Customer Service Desk
                          </h3>
                          <p className="text-xs text-ink-subtle">{portalContext.officeHours}</p>
                        </div>
                      </div>
                      <dl className="mt-2 flex flex-col gap-2 border-t border-border pt-3 text-sm">
                        <div className="flex flex-wrap gap-2">
                          <dt className="font-semibold text-ink-subtle">Email:</dt>
                          <dd className="text-ink">{portalContext.supportEmail}</dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <dt className="font-semibold text-ink-subtle">Phone:</dt>
                          <dd className="text-ink tabular-nums">{portalContext.supportPhone}</dd>
                        </div>
                      </dl>
                    </article>
                  )
                ) : (
                  <AccordionGroup defaultExpandedKeys={['dept-cs']}>
                    {departmentContacts.map((item) => (
                      <AccordionItem
                        key={item.id}
                        id={item.id}
                        badge={item.badge}
                        subtitle={item.subtitle}
                        title={item.title}
                      >
                        <div className="flex flex-col gap-2">
                          {item.paragraphs.map((paragraph, idx) => (
                            <p key={`${item.id}-${idx}`}>{paragraph}</p>
                          ))}
                        </div>
                      </AccordionItem>
                    ))}
                  </AccordionGroup>
                )}
              </section>

              {editorialBlocks.length > 0 ? (
                <PageBlocks blocks={editorialBlocks} locale={locale} />
              ) : null}

              <PageRichText content={activeHomePage?.content} locale={locale} />

              {pages.length > 0 ? (
                <section
                  aria-label={`${country.name} published pages`}
                  className="flex flex-col gap-5"
                >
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
                            <h3 className="mt-3 font-display text-xl font-bold tracking-tight text-ink">
                              <AppLink href={pageHref} variant="inline">
                                {page.title}
                              </AppLink>
                            </h3>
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
            </PortalTabPanel>

            {/* Tab 2: Import */}
            <PortalTabPanel id="import">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Inbound Operations
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Import — Procedures &amp; Local Rules
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Arrival notice procedures, cargo claims, equipment return rules, and local
                    demurrage payment guidance for {country.name}.
                  </p>
                </div>
                <AppLink href={`${basePath}/contact-us`} variant="pill">
                  Contact Customer Service
                </AppLink>
              </div>

              <AccordionGroup defaultExpandedKeys={['import-contacts']}>
                <AccordionItem
                  id="import-contacts"
                  badge="Directory"
                  subtitle={`Key inbound operations desks and payment contacts for ${country.name}`}
                  title="Contacts and Resources — Import"
                >
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table
                      aria-label={`${country.name} import contacts`}
                      className="w-full border-collapse text-left text-sm"
                    >
                      <thead className="bg-navy text-xs font-semibold tracking-wider text-on-dark uppercase">
                        <tr>
                          <th scope="col" className="px-4 py-3">
                            Division
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Contact
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Phone &amp; Hours
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-surface text-ink">
                        {importContactRows.map((row) => (
                          <tr key={row.division} className="even:bg-surface-muted">
                            <td className="px-4 py-3 font-semibold">{row.division}</td>
                            <td className="px-4 py-3 font-mono text-xs text-brand">
                              {row.contact}
                            </td>
                            <td className="px-4 py-3 text-ink-muted">{row.hours}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AccordionItem>

                {importAccordions.map((item) => (
                  <AccordionItem
                    key={item.id}
                    id={item.id}
                    badge={item.badge}
                    subtitle={item.subtitle}
                    title={item.title}
                  >
                    <div className="flex flex-col gap-2">
                      {item.paragraphs.map((paragraph, idx) => (
                        <p key={`${item.id}-${idx}`}>{paragraph}</p>
                      ))}
                    </div>
                  </AccordionItem>
                ))}
              </AccordionGroup>

              <aside className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-subtle p-6">
                <div>
                  <h3 className="font-display text-lg font-bold text-ink">
                    Need an Import Form or Cargo Claim?
                  </h3>
                  <p className="mt-1 text-sm text-ink-muted">
                    Open the Resources tab to access online forms, COD procedures, and guides.
                  </p>
                </div>
                <BrandButton variant="primary" onPress={() => setActiveTab('resources')}>
                  Go to Resources &amp; Forms
                  <IconArrowRight className="h-4 w-4" />
                </BrandButton>
              </aside>
            </PortalTabPanel>

            {/* Tab 3: Export */}
            <PortalTabPanel id="export">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Outbound Operations
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Export
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Schedules, CY/SI cut-offs, and export filing rules for {country.name}.
                  </p>
                </div>

                <fieldset
                  aria-label="Export section view"
                  className="m-0 inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted p-1"
                >
                  {(
                    [
                      { key: 'schedules', label: 'Schedules & Cut-off' },
                      { key: 'procedures', label: 'Procedures & Local Rules' },
                    ] as const
                  ).map((option) => {
                    const isActive = exportView === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setExportView(option.key)}
                        className={cn(
                          'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          isActive
                            ? 'bg-navy text-on-dark shadow-xs'
                            : 'text-ink-muted hover:text-ink',
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </fieldset>
              </div>

              {exportView === 'schedules' ? (
                <div className="flex flex-col gap-6">
                  {scheduleBlocks.length > 0 ? (
                    <PageBlocks blocks={scheduleBlocks} locale={locale} />
                  ) : (
                    <p className="rounded-2xl border border-border bg-surface p-6 text-sm text-ink-muted card-elevated">
                      No export cut-off schedule table has been published for {country.name} yet.
                    </p>
                  )}

                  <AccordionGroup defaultExpandedKeys={['export-vessel-schedule']}>
                    {exportScheduleAccordions.map((item) => (
                      <AccordionItem
                        key={item.id}
                        id={item.id}
                        subtitle={item.subtitle}
                        title={item.title}
                      >
                        <div className="flex flex-col gap-2">
                          {item.paragraphs.map((paragraph, idx) => (
                            <p key={`${item.id}-${idx}`}>{paragraph}</p>
                          ))}
                        </div>
                      </AccordionItem>
                    ))}
                  </AccordionGroup>

                  <div className="grid gap-4 md:grid-cols-2">
                    <article className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-surface p-5 card-elevated">
                      <div>
                        <h3 className="font-display text-base font-bold text-ink">
                          Equipment Resources
                        </h3>
                        <p className="mt-1 text-sm text-ink-muted">
                          Empty pick-up depot availability and container release guidance.
                        </p>
                      </div>
                      <BrandButton
                        size="sm"
                        variant="secondary"
                        onPress={() => setActiveTab('resources')}
                      >
                        View
                      </BrandButton>
                    </article>
                    <article className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-surface p-5 card-elevated">
                      <div>
                        <h3 className="font-display text-base font-bold text-ink">
                          Terminal Reservations &amp; Forms
                        </h3>
                        <p className="mt-1 text-sm text-ink-muted">
                          Submit B/L amendments and special cargo requests directly online.
                        </p>
                      </div>
                      <BrandButton
                        size="sm"
                        variant="secondary"
                        onPress={() => setActiveTab('resources')}
                      >
                        Forms
                      </BrandButton>
                    </article>
                  </div>
                </div>
              ) : (
                <AccordionGroup defaultExpandedKeys={['export-contacts']}>
                  {exportProcedureAccordions.map((item) => (
                    <AccordionItem
                      key={item.id}
                      id={item.id}
                      subtitle={item.subtitle}
                      title={item.title}
                    >
                      <div className="flex flex-col gap-2">
                        {item.paragraphs.map((paragraph, idx) => (
                          <p key={`${item.id}-${idx}`}>{paragraph}</p>
                        ))}
                      </div>
                    </AccordionItem>
                  ))}
                </AccordionGroup>
              )}
            </PortalTabPanel>

            {/* Tab 4: Local Charges */}
            <PortalTabPanel id="local-charges">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Tariffs &amp; Settlement
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Local Charges
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Local terminal handling tariffs, payment instructions, and demurrage &amp;
                    detention rules for {country.name}.
                  </p>
                </div>

                <fieldset
                  aria-label="Local charges view"
                  className="m-0 inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted p-1"
                >
                  {(
                    [
                      { key: 'tariffs', label: 'List of Local Charges' },
                      { key: 'demurrage', label: 'Demurrage & Detention' },
                    ] as const
                  ).map((option) => {
                    const isActive = chargesView === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setChargesView(option.key)}
                        className={cn(
                          'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          isActive
                            ? 'bg-navy text-on-dark shadow-xs'
                            : 'text-ink-muted hover:text-ink',
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </fieldset>
              </div>

              {chargesView === 'tariffs' ? (
                <div className="flex flex-col gap-6">
                  {tariffBlocks.length > 0 ? (
                    <PageBlocks blocks={tariffBlocks} locale={locale} />
                  ) : (
                    <p className="rounded-2xl border border-border bg-surface p-6 text-sm text-ink-muted card-elevated">
                      No local tariff table has been published for {country.name} yet.
                    </p>
                  )}

                  <AccordionGroup defaultExpandedKeys={['charges-ach-wire']}>
                    {paymentAccordions.map((item) => (
                      <AccordionItem
                        key={item.id}
                        id={item.id}
                        badge={item.badge}
                        subtitle={item.subtitle}
                        title={item.title}
                      >
                        <div className="flex flex-col gap-2">
                          {item.paragraphs.map((paragraph, idx) => (
                            <p key={`${item.id}-${idx}`}>{paragraph}</p>
                          ))}
                        </div>
                      </AccordionItem>
                    ))}
                  </AccordionGroup>

                  <aside className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-subtle p-6">
                    <div>
                      <h3 className="font-display text-lg font-bold text-ink">
                        Request a Corridor Surcharge Quotation
                      </h3>
                      <p className="mt-1 text-sm text-ink-muted">
                        Need binding freight rates or special equipment surcharges?
                      </p>
                    </div>
                    <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="cta">
                      Contact Sales
                      <IconArrowRight className="h-4 w-4" />
                    </AppLink>
                  </aside>
                </div>
              ) : (
                <AccordionGroup defaultExpandedKeys={['dd-overview']}>
                  {demurrageAccordions.map((item) => (
                    <AccordionItem
                      key={item.id}
                      id={item.id}
                      badge={item.badge}
                      subtitle={item.subtitle}
                      title={item.title}
                    >
                      <div className="flex flex-col gap-2">
                        {item.paragraphs.map((paragraph, idx) => (
                          <p key={`${item.id}-${idx}`}>{paragraph}</p>
                        ))}
                      </div>
                    </AccordionItem>
                  ))}
                </AccordionGroup>
              )}
            </PortalTabPanel>

            {/* Tab 5: Local Solutions */}
            <PortalTabPanel id="local-solutions">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Intermodal &amp; Digital
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Local Solutions
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Domestic intermodal programs and digital shipping services tailored for{' '}
                    {country.name}.
                  </p>
                </div>

                <fieldset
                  aria-label="Local solutions view"
                  className="m-0 inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted p-1"
                >
                  {(
                    [
                      { key: 'local', label: 'Local Services' },
                      { key: 'digital', label: 'Local Digital Services' },
                    ] as const
                  ).map((option) => {
                    const isActive = solutionsView === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setSolutionsView(option.key)}
                        className={cn(
                          'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          isActive
                            ? 'bg-navy text-on-dark shadow-xs'
                            : 'text-ink-muted hover:text-ink',
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </fieldset>
              </div>

              {solutionsView === 'local' ? (
                <div className="flex flex-col gap-6">
                  <AccordionGroup defaultExpandedKeys={['sol-intermodal']}>
                    {localSolutionsData.localServices.map((item) => (
                      <AccordionItem
                        key={item.id}
                        id={item.id}
                        badge={item.badge}
                        subtitle={item.subtitle}
                        title={item.title}
                      >
                        <div className="flex flex-col gap-2">
                          {item.paragraphs.map((paragraph, idx) => (
                            <p key={`${item.id}-${idx}`}>{paragraph}</p>
                          ))}
                        </div>
                      </AccordionItem>
                    ))}
                  </AccordionGroup>

                  <aside className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-subtle p-6">
                    <div>
                      <h3 className="font-display text-lg font-bold text-ink">
                        Explore Custom Supply Chain Routing
                      </h3>
                      <p className="mt-1 text-sm text-ink-muted">
                        Connect with our {country.name} commercial team for intermodal and special
                        cargo solutions.
                      </p>
                    </div>
                    <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="cta">
                      Contact Sales
                      <IconArrowRight className="h-4 w-4" />
                    </AppLink>
                  </aside>
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {localSolutionsData.digitalServices.map((card) => (
                    <article
                      key={card.id}
                      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-6 card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-tint text-brand">
                          <IconCompass className="h-4 w-4" />
                        </span>
                        <span className="rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                          {card.badge}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-ink">{card.title}</h3>
                      <p className="text-sm leading-relaxed text-ink-muted">{card.description}</p>
                    </article>
                  ))}
                </div>
              )}
            </PortalTabPanel>

            {/* Tab 6: Resources */}
            <PortalTabPanel id="resources">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Forms &amp; Documentation
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Resources
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Online request forms, operational guides, and useful links for {country.name}.
                  </p>
                </div>

                <fieldset
                  aria-label="Resources view"
                  className="m-0 inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface-muted p-1"
                >
                  {(
                    [
                      { key: 'forms', label: 'Form Library' },
                      { key: 'guides', label: 'Guides & Manuals' },
                      { key: 'links', label: 'Useful Files & Links' },
                    ] as const
                  ).map((option) => {
                    const isActive = resourcesView === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setResourcesView(option.key)}
                        className={cn(
                          'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          isActive
                            ? 'bg-navy text-on-dark shadow-xs'
                            : 'text-ink-muted hover:text-ink',
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </fieldset>
              </div>

              {resourcesView === 'forms' ? (
                <div className="flex flex-col gap-8">
                  {forms.length > 0 ? (
                    <section
                      aria-label={`${country.name} online forms`}
                      className="flex flex-col gap-5"
                    >
                      <div className="grid gap-6 md:grid-cols-2">
                        {forms.map((form) => (
                          <DynamicForm key={form.id} form={form} locale={locale} />
                        ))}
                      </div>
                    </section>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-6 card-elevated">
                      <div>
                        <h3 className="font-display text-base font-bold text-ink">
                          No local forms published for {country.name} yet
                        </h3>
                        <p className="mt-1 text-sm text-ink-muted">
                          Use the global Sales or Contact Us channels to submit a request.
                        </p>
                      </div>
                      <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="cta">
                        Contact Sales
                      </AppLink>
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    <h3 className="font-display text-lg font-bold text-ink">
                      Standard Form Directory
                    </h3>
                    <AccordionGroup defaultExpandedKeys={['res-bl-amend']}>
                      {resourcesData.formDirectory.map((item) => (
                        <AccordionItem
                          key={item.id}
                          id={item.id}
                          subtitle={item.subtitle}
                          title={item.title}
                        >
                          <div className="flex flex-col gap-2">
                            {item.paragraphs.map((paragraph, idx) => (
                              <p key={`${item.id}-${idx}`}>{paragraph}</p>
                            ))}
                          </div>
                        </AccordionItem>
                      ))}
                    </AccordionGroup>
                  </div>
                </div>
              ) : null}

              {resourcesView === 'guides' ? (
                <div className="flex flex-col gap-6">
                  <div className="grid gap-5 md:grid-cols-2">
                    {resourcesData.guides.map((guide) => (
                      <article
                        key={guide.id}
                        className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-6 card-elevated"
                      >
                        <span className="w-fit rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                          {guide.badge}
                        </span>
                        <h3 className="font-display text-base font-bold text-ink">{guide.title}</h3>
                        <p className="text-sm leading-relaxed text-ink-muted">
                          {guide.description}
                        </p>
                      </article>
                    ))}
                  </div>
                  {pages.length > 0 ? (
                    <div className="flex flex-col gap-3">
                      <h3 className="font-display text-lg font-bold text-ink">
                        Published {country.name} Guide Pages
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2">
                        {pages.map((page) => {
                          const pageHref =
                            page.slug === 'home'
                              ? `${basePath}/local-information/${country.slug}`
                              : `${basePath}/local-information/${country.slug}/${page.slug}`;
                          return (
                            <article
                              key={page.id}
                              className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-5 card-elevated"
                            >
                              <h4 className="font-display text-base font-bold text-ink">
                                <AppLink href={pageHref} variant="inline">
                                  {page.title}
                                </AppLink>
                              </h4>
                              {page.summary ? (
                                <p className="text-sm text-ink-muted">{page.summary}</p>
                              ) : null}
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {resourcesView === 'links' ? (
                <div className="grid gap-5 md:grid-cols-3">
                  {resourcesData.usefulLinks.map((linkCard) => {
                    const cardHref =
                      linkCard.id === 'link-advisories'
                        ? `${basePath}/newsroom`
                        : linkCard.id === 'link-support'
                          ? `${basePath}/contact-us`
                          : `${basePath}/services`;
                    return (
                      <article
                        key={linkCard.id}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-6 card-elevated"
                      >
                        <div className="flex flex-col gap-2.5">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-on-dark">
                            <IconNewspaper className="h-4 w-4" />
                          </span>
                          <span className="w-fit rounded-md border border-brand-tint-border bg-brand-tint px-2 py-0.5 text-xs font-semibold text-brand">
                            {linkCard.badge}
                          </span>
                          <h3 className="font-display text-base font-bold text-ink">
                            {linkCard.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-ink-muted">
                            {linkCard.description}
                          </p>
                        </div>
                        <AppLink href={cardHref} variant="inline">
                          Open resource
                          <IconArrowRight className="h-3.5 w-3.5" />
                        </AppLink>
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </PortalTabPanel>
          </PortalTabPanels>
        </PortalTabs>
      </div>
    </main>
  );
}
