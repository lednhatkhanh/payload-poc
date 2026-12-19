'use client';

import type { Form, HeroBlock, Navigation, Page, SiteSetting } from '@repo/payload-types';
import {
  AppLink,
  BrandButton,
  cn,
  IconArrowRight,
  IconCalendar,
  IconCompass,
  IconInfo,
  IconReceipt,
  IconShip,
  ResponsiveMedia,
} from '@repo/ui';
import { useRouter } from 'next/navigation';
import type React from 'react';
import { useState } from 'react';
import { localizeInternalHref } from '../lib/locales.ts';
import { DynamicForm } from './DynamicForm.tsx';
import { PageBlocks, PageRichText } from './PageBlocks.tsx';
import { PortalChrome } from './PortalChrome.tsx';
import { sanitizeHref } from './RichText.tsx';

type TrackingResult = {
  eta: string;
  reference: string;
  route: string;
  service: string;
  status: string;
  vessel: string;
};

export type PortalShellProps = {
  forms?: Form[];
  locale: string;
  navigation?: Navigation | null;
  onQuickAction?: () => void;
  pages?: Page[];
  siteSettings?: SiteSetting | null;
  starterPage: Page | null;
};

const QUICK_OPS_TABS = [
  {
    id: 'track',
    label: 'Track',
    placeholder: 'Enter Container or B/L number (e.g. ONEU1234567)',
    cta: 'Track Shipment',
    icon: IconShip,
  },
  {
    id: 'schedules',
    label: 'Schedules',
    placeholder: 'Origin / Destination port (e.g. Ho Chi Minh → Hamburg)',
    cta: 'Find Vessel Schedule',
    icon: IconCalendar,
  },
  {
    id: 'price',
    label: 'Quote',
    placeholder: 'Service lane or trade corridor (e.g. FP2, EC1, AG1)',
    cta: 'Request Quote',
    icon: IconReceipt,
  },
  {
    id: 'book',
    label: 'Book',
    placeholder: 'Commodity or equipment type (e.g. 40HC Dry / Reefer)',
    cta: 'Start Booking',
    icon: IconCompass,
  },
] as const;

const NETWORK_METRICS = [
  { value: '27', label: 'Portals Consolidated' },
  { value: '7', label: 'Shipping Regions' },
  { value: '3', label: 'Active Locales' },
  { value: '1', label: 'Unified Platform' },
] as const;

/**
 * Flagship Maritime Editorial Portal shell rendered across the Global storefront.
 * Absorbs a leading `hero` layout block into the single full-bleed photographic hero
 * so the homepage never stacks two duplicate hero banners.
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
  const router = useRouter();
  const basePath = `/${locale}`;
  const [activeTab, setActiveTab] = useState<(typeof QUICK_OPS_TABS)[number]['id']>('track');
  const [quickQuery, setQuickQuery] = useState('');
  const [trackingResult, setTrackingResult] = useState<TrackingResult | null>(null);

  const rawLayout = starterPage?.layout ?? [];
  const leadingHero: HeroBlock | null =
    rawLayout.length > 0 && rawLayout[0]?.blockType === 'hero' ? rawLayout[0] : null;
  const remainingBlocks = leadingHero ? rawLayout.slice(1) : rawLayout;

  const heroTitle = starterPage ? starterPage.title : 'ONE Global Shipping Portal';
  const heroEyebrow = leadingHero?.eyebrow ?? `Live CMS Document • Locale: ${locale.toUpperCase()}`;
  const heroSummary =
    starterPage?.summary ||
    leadingHero?.subheading ||
    'No published starter page found in CMS yet. Create and publish a "home" page in Payload Admin to see live updates here.';

  const cmsHeroMedia =
    siteSettings?.heroImage && typeof siteSettings.heroImage === 'object'
      ? siteSettings.heroImage
      : leadingHero?.media && typeof leadingHero.media === 'object'
        ? leadingHero.media
        : null;

  const secondaryCtaHref =
    localizeInternalHref(sanitizeHref(leadingHero?.ctaHref), locale) ??
    `${basePath}/local-information`;
  const secondaryCtaLabel = leadingHero?.ctaLabel ?? 'Explore Local Information Portals';

  const currentTab = QUICK_OPS_TABS.find((tab) => tab.id === activeTab) ?? QUICK_OPS_TABS[0];
  const generalForms = forms.filter((form) => form.slug !== 'contact-our-sales-team');
  const hasSalesForm = forms.some((form) => form.slug === 'contact-our-sales-team');

  function handleHeroSchedule(): void {
    if (onQuickAction) {
      onQuickAction();
      return;
    }
    router.push(`${basePath}/services`);
  }

  function handleQuickOpsAction(): void {
    if (onQuickAction) {
      onQuickAction();
      return;
    }

    if (activeTab === 'track') {
      const reference = quickQuery.trim().toUpperCase() || 'ONEU1234567';
      setTrackingResult({
        eta: '14 Jan 2027',
        reference,
        route: 'Cat Lai (VN) → Rotterdam (NL)',
        service: 'FP2 Europe Express',
        status: 'In Transit — On Schedule',
        vessel: 'ONE APUS',
      });
      return;
    }

    if (activeTab === 'schedules') {
      router.push(`${basePath}/services`);
      return;
    }

    router.push(`${basePath}/contact-us/contact-our-sales-team`);
  }

  function handleQuickOpsSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    handleQuickOpsAction();
  }

  return (
    <PortalChrome
      locale={locale}
      navigation={navigation}
      onQuickAction={onQuickAction}
      siteSettings={siteSettings}
    >
      <main className="flex flex-1 flex-col">
        {/* Full-bleed Maritime Photographic Hero */}
        <section className="relative hero-min-h overflow-hidden bg-navy text-on-dark">
          {cmsHeroMedia ? (
            <div className="absolute inset-0">
              <ResponsiveMedia
                className="h-full w-full"
                figureClassName="h-full w-full"
                media={cmsHeroMedia}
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

          <div className="relative mx-auto flex max-w-7xl flex-col justify-center px-6 pt-16 pb-24 lg:pt-24 lg:pb-28">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-border-on-dark bg-glass-dark px-3.5 py-1 text-xs font-semibold tracking-wider text-on-dark uppercase backdrop-blur-sm">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
                {heroEyebrow}
              </p>

              <h1 className="mt-5 font-display text-4xl leading-tight font-bold tracking-tight text-on-dark sm:text-5xl">
                {heroTitle}
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-on-dark-muted sm:text-lg">
                {heroSummary}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <BrandButton size="lg" variant="hero" onPress={handleHeroSchedule}>
                  Find Vessel Schedule
                  <IconArrowRight className="h-4 w-4" />
                </BrandButton>
                <AppLink href={secondaryCtaHref} variant="cta-outline">
                  {secondaryCtaLabel}
                </AppLink>
              </div>
            </div>

            {cmsHeroMedia?.caption ? (
              <p className="mt-8 max-w-lg text-xs font-medium text-on-dark-muted">
                {cmsHeroMedia.caption}
              </p>
            ) : null}
          </div>
        </section>

        {/* Elevated Floating Quick Operations Bar */}
        <section
          aria-label="Quick shipping operations"
          id="track"
          className="relative z-10 mx-auto -mt-12 w-full max-w-7xl px-6"
        >
          <div className="overflow-hidden rounded-2xl border border-border bg-surface card-elevated-hover">
            <div className="flex flex-wrap border-b border-border bg-surface-muted px-2 pt-2">
              {QUICK_OPS_TABS.map((tab) => {
                const TabIcon = tab.icon;
                const isSelected = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    id={tab.id === 'track' ? undefined : tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setTrackingResult(null);
                    }}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-2 rounded-t-xl border-b-2 px-4 py-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                      isSelected
                        ? 'border-brand bg-surface text-brand'
                        : 'border-transparent text-ink-muted hover:text-ink',
                    )}
                  >
                    <TabIcon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6"
              onSubmit={handleQuickOpsSubmit}
            >
              <div className="flex-1">
                <input
                  id="quick-ops-input"
                  aria-label={currentTab.label}
                  type="text"
                  value={quickQuery}
                  placeholder={currentTab.placeholder}
                  onChange={(event) => setQuickQuery(event.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm text-ink transition-colors outline-none placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <BrandButton size="md" variant="primary" onPress={handleQuickOpsAction}>
                  {currentTab.cta}
                  <IconArrowRight className="h-4 w-4" />
                </BrandButton>
                <AppLink href={`${basePath}/local-information`} variant="pill">
                  Country Portals
                </AppLink>
              </div>
            </form>

            {trackingResult ? (
              <output className="mx-5 mb-5 flex flex-col gap-3 rounded-xl border border-success-border bg-success-tint px-4 py-3.5 sm:mx-6 sm:mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-ink">
                      {trackingResult.reference}
                    </span>
                    <span className="rounded-full border border-success-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-success">
                      {trackingResult.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTrackingResult(null)}
                    className="cursor-pointer text-xs font-semibold text-ink-muted hover:text-ink"
                  >
                    Dismiss
                  </button>
                </div>
                <dl className="grid gap-2 text-xs text-ink-muted sm:grid-cols-3">
                  <div>
                    <dt className="font-semibold text-ink-subtle">Vessel &amp; Service</dt>
                    <dd className="font-medium text-ink">
                      {trackingResult.vessel} • {trackingResult.service}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink-subtle">Route</dt>
                    <dd className="font-medium text-ink">{trackingResult.route}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink-subtle">Estimated Arrival</dt>
                    <dd className="font-medium text-ink">{trackingResult.eta}</dd>
                  </div>
                </dl>
                <p className="text-xs text-ink-subtle">
                  Demo data — live ERP tracking out of POC scope.
                </p>
              </output>
            ) : null}

            <div className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border bg-surface-muted sm:grid-cols-4 sm:divide-y-0">
              {NETWORK_METRICS.map((metric) => (
                <div key={metric.label} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="font-display text-2xl font-bold tracking-tight text-navy tabular-nums">
                    {metric.value}
                  </span>
                  <span className="text-xs font-medium text-ink-muted">{metric.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Main Editorial Content */}
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-14 px-6 py-12 lg:py-16">
          {siteSettings?.announcementBanner ? (
            <div className="flex items-start gap-3 rounded-xl border border-l-4 border-border border-l-brand bg-surface px-5 py-4 card-elevated">
              <IconInfo className="mt-0.5 h-5 w-5" tone="brand" />
              <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{siteSettings.announcementBanner}</p>
                <AppLink href={`${basePath}/newsroom`} variant="inline">
                  Open Newsroom
                  <IconArrowRight className="h-3.5 w-3.5" />
                </AppLink>
              </div>
            </div>
          ) : null}

          <PageBlocks blocks={remainingBlocks} locale={locale} />

          <PageRichText content={starterPage?.content} locale={locale} />

          {pages.length > 0 ? (
            <section aria-label="Published CMS pages" className="flex flex-col gap-6">
              <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Corporate Directory
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                    Published Global Pages
                  </h2>
                </div>
                <AppLink href={`${basePath}/local-information`} variant="inline">
                  Browse 26 country portals
                  <IconArrowRight className="h-3.5 w-3.5" />
                </AppLink>
              </header>

              <div className="grid gap-5 md:grid-cols-3">
                {pages.map((page) => {
                  const pageHref = page.slug === 'home' ? basePath : `${basePath}/${page.slug}`;
                  return (
                    <article
                      key={page.id}
                      className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-6 card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
                    >
                      <div className="flex flex-col gap-2.5">
                        <span className="w-fit rounded-md bg-brand-tint px-2.5 py-0.5 text-xs font-semibold tracking-wide text-brand uppercase">
                          /{page.slug}
                        </span>
                        <h2 className="font-display text-lg font-bold tracking-tight text-ink">
                          <AppLink href={pageHref} variant="inline">
                            {page.title}
                          </AppLink>
                        </h2>
                        {page.summary ? (
                          <p className="text-sm leading-relaxed text-ink-muted">{page.summary}</p>
                        ) : null}
                      </div>
                      <div className="border-t border-border pt-3 text-xs font-semibold text-brand">
                        Open page →
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>

        {/* Dedicated Online Shipping Forms Band */}
        {generalForms.length > 0 || hasSalesForm ? (
          <section
            aria-label="Global shipping forms"
            className="border-t border-border bg-surface-subtle py-14 lg:py-16"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
              <header className="max-w-2xl">
                <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                  Self-Service Portal
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                  Online Shipping Forms
                </h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Submit inquiries directly to global operations teams with accessible validation
                  powered by React Aria and Payload Form Builder.
                </p>
              </header>
              <div className="grid gap-6 md:grid-cols-2">
                {generalForms.map((form) => (
                  <DynamicForm key={form.id} form={form} locale={locale} />
                ))}
                {hasSalesForm ? (
                  <article className="flex flex-col justify-between gap-6 rounded-2xl border border-t-4 border-border border-t-brand bg-surface p-6 card-elevated lg:p-8">
                    <div className="flex flex-col gap-3">
                      <span className="w-fit rounded-md bg-brand-tint px-2.5 py-0.5 text-xs font-semibold tracking-wide text-brand uppercase">
                        Guided 2-Step Wizard
                      </span>
                      <h3 className="font-display text-xl font-bold tracking-tight text-ink">
                        Contact Our Sales Team
                      </h3>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        Need container rate quotations, contract allocations, or trade-lane
                        advisory? Launch our guided 2-step sales inquiry wizard routed to your
                        regional desk.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 border-t border-border pt-5">
                      <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="cta">
                        Launch 2-Step Sales Inquiry
                        <IconArrowRight className="h-4 w-4" />
                      </AppLink>
                      <AppLink href={`${basePath}/contact-us`} variant="inline">
                        Browse Local Offices
                      </AppLink>
                    </div>
                  </article>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </PortalChrome>
  );
}
