'use client';

import type {
  AdvisoryBannerBlock,
  HeroBlock,
  LocalChargesTariffsBlock,
  LocalOfficesBlock,
  Page,
  RichContentBlock,
  SchedulesCutoffsBlock,
  ServiceGridBlock,
} from '@repo/payload-types';
import {
  AppLink,
  cn,
  IconAlertTriangle,
  IconArrowRight,
  IconCalendar,
  IconClock,
  IconInfo,
  IconMail,
  IconMapPin,
  IconPhone,
  ResponsiveMedia,
} from '@repo/ui';
import type React from 'react';
import { localizeInternalHref } from '../lib/locales.ts';
import { RichText, sanitizeHref } from './RichText.tsx';

export type PageLayoutBlock = NonNullable<Page['layout']>[number];

export type PageBlocksProps = {
  blocks?: Page['layout'];
  locale: string;
};

export type PageRichTextProps = {
  className?: string;
  content?: Page['content'];
  locale: string;
};

const SERVICE_FALLBACK_IMAGES = [
  '/images/fallback-service-1.jpg',
  '/images/fallback-service-2.jpg',
  '/images/fallback-service-3.jpg',
] as const;

const ADVISORY_CONTAINER_STYLES: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'border-border border-l-4 border-l-brand bg-surface text-ink',
  warning: 'border-warning-border border-l-4 border-l-warning bg-warning-tint text-ink',
  urgent: 'border-danger-border border-l-4 border-l-danger bg-danger-tint text-ink',
};

const ADVISORY_BADGE_STYLES: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'bg-brand text-brand-foreground',
  warning: 'bg-warning text-brand-foreground',
  urgent: 'bg-danger text-brand-foreground',
};

const ADVISORY_ICON_STYLES: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'text-brand',
  warning: 'text-warning',
  urgent: 'text-danger',
};

const ADVISORY_LABELS: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'Advisory',
  warning: 'Warning',
  urgent: 'Urgent',
};

function HeroBlockView({ block, locale }: { block: HeroBlock; locale: string }): React.JSX.Element {
  const safeHref = localizeInternalHref(sanitizeHref(block.ctaHref), locale);
  const hasMedia = Boolean(block.media && typeof block.media === 'object');

  return (
    <section className="relative overflow-hidden rounded-2xl bg-navy text-on-dark card-elevated">
      {hasMedia && block.media && typeof block.media === 'object' ? (
        <div className="absolute inset-0">
          <ResponsiveMedia
            className="h-full w-full"
            media={block.media}
            preferredSize="hero"
            showCaption={false}
            sizes="(min-width: 1280px) 1232px, 100vw"
            variant="hero-bleed"
          />
        </div>
      ) : null}

      <div aria-hidden="true" className="absolute inset-0 hero-scrim" />

      <div className="relative flex flex-col justify-center gap-4 px-8 py-14 lg:px-12 lg:py-16">
        {block.eyebrow ? (
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border-on-dark bg-glass-dark px-3.5 py-1 text-xs font-semibold tracking-wider text-on-dark uppercase backdrop-blur-sm">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
            {block.eyebrow}
          </p>
        ) : null}
        <h2 className="max-w-2xl font-display text-3xl leading-tight font-bold tracking-tight text-on-dark sm:text-4xl">
          {block.heading}
        </h2>
        {block.subheading ? (
          <p className="max-w-2xl text-base leading-relaxed text-on-dark-muted">
            {block.subheading}
          </p>
        ) : null}
        {safeHref && block.ctaLabel ? (
          <div className="pt-2">
            <AppLink href={safeHref} variant="cta">
              {block.ctaLabel}
              <IconArrowRight className="h-4 w-4" />
            </AppLink>
          </div>
        ) : null}
        {hasMedia && block.media && typeof block.media === 'object' && block.media.caption ? (
          <p className="pt-2 text-xs font-medium text-on-dark-muted">{block.media.caption}</p>
        ) : null}
      </div>
    </section>
  );
}

function ServiceGridBlockView({
  block,
  locale,
}: {
  block: ServiceGridBlock;
  locale: string;
}): React.JSX.Element {
  const services = block.services ?? [];

  return (
    <section className="flex flex-col gap-6">
      {block.heading || block.description ? (
        <header className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            Global Network Loops
          </p>
          {block.heading ? (
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {block.heading}
            </h2>
          ) : null}
          {block.description ? (
            <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">{block.description}</p>
          ) : null}
        </header>
      ) : null}

      <div className="grid gap-6 md:grid-cols-3">
        {services.map((service, index) => {
          const safeHref = localizeInternalHref(sanitizeHref(service.href), locale);
          const fallbackSrc =
            SERVICE_FALLBACK_IMAGES[index % SERVICE_FALLBACK_IMAGES.length] ??
            SERVICE_FALLBACK_IMAGES[0];
          const hasCmsMedia = Boolean(service.media && typeof service.media === 'object');

          return (
            <article
              key={service.id ?? `${service.title}-${index}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface card-elevated transition-all hover:border-brand-tint-border hover:card-elevated-hover"
            >
              <div className="relative aspect-video overflow-hidden bg-navy">
                {hasCmsMedia && service.media && typeof service.media === 'object' ? (
                  <ResponsiveMedia
                    className="h-full w-full"
                    media={service.media}
                    preferredSize="card"
                    sizes="(min-width: 768px) 400px, 100vw"
                    variant="card-zoom"
                  />
                ) : (
                  // oxlint-disable-next-line nextjs/no-img-element -- Decorative real maritime fallback photograph
                  <img
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    decoding="async"
                    loading="lazy"
                    src={fallbackSrc}
                  />
                )}
                {service.code ? (
                  <span className="absolute top-3 left-3 rounded-md bg-brand px-2.5 py-1 text-xs font-bold tracking-wider text-brand-foreground uppercase shadow-sm">
                    {service.code}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col gap-2.5 p-6">
                <h3 className="font-display text-lg font-bold tracking-tight text-ink">
                  {safeHref ? (
                    <AppLink href={safeHref} variant="inline">
                      {service.title}
                    </AppLink>
                  ) : (
                    service.title
                  )}
                </h3>
                {service.description ? (
                  <p className="flex-1 text-sm leading-relaxed text-ink-muted">
                    {service.description}
                  </p>
                ) : (
                  <div className="flex-1" />
                )}
                {safeHref ? (
                  <div className="mt-2 border-t border-border pt-3 text-xs font-semibold text-brand">
                    Explore lane →
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function LocalOfficesBlockView({ block }: { block: LocalOfficesBlock }): React.JSX.Element {
  const offices = block.offices ?? [];

  return (
    <section className="flex flex-col gap-5">
      {block.heading ? (
        <header className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            Regional Desks
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            {block.heading}
          </h2>
        </header>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        {offices.map((office, index) => {
          const phoneHref = office.phone ? `tel:${office.phone.replace(/[^\d+]/g, '')}` : null;
          const emailHref = office.email ? `mailto:${office.email}` : null;
          return (
            <article
              key={office.id ?? `${office.officeName}-${index}`}
              className="flex flex-col gap-3 rounded-2xl border border-t-4 border-border border-t-brand bg-surface p-6 card-elevated"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-bold tracking-tight text-ink">
                  {office.officeName}
                </h3>
                {office.city ? (
                  <span className="rounded-full border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                    {office.city}
                  </span>
                ) : null}
              </div>
              <p className="flex items-start gap-2 text-sm text-ink-muted">
                <IconMapPin className="mt-0.5 h-4 w-4" tone="subtle" />
                <span>{office.address}</span>
              </p>
              <dl className="mt-2 flex flex-col gap-2.5 border-t border-border pt-4 text-sm">
                {office.phone && phoneHref ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <IconPhone className="h-4 w-4" tone="brand" />
                    <dt className="font-semibold text-ink-subtle">Phone:</dt>
                    <dd>
                      <AppLink href={phoneHref} variant="inline">
                        {office.phone}
                      </AppLink>
                    </dd>
                  </div>
                ) : null}
                {office.email && emailHref ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <IconMail className="h-4 w-4" tone="brand" />
                    <dt className="font-semibold text-ink-subtle">Email:</dt>
                    <dd>
                      <AppLink href={emailHref} variant="inline">
                        {office.email}
                      </AppLink>
                    </dd>
                  </div>
                ) : null}
                {office.hours ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <IconClock className="h-4 w-4" tone="subtle" />
                    <dt className="font-semibold text-ink-subtle">Hours:</dt>
                    <dd className="font-medium text-ink">{office.hours}</dd>
                  </div>
                ) : null}
              </dl>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function SchedulesCutoffsBlockView({ block }: { block: SchedulesCutoffsBlock }): React.JSX.Element {
  const schedules = block.schedules ?? [];
  const tableLabel = block.heading ?? 'Schedules & Cut-offs';

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            Vessel Operations
          </p>
          {block.heading ? (
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
              {block.heading}
            </h2>
          ) : null}
        </div>
        {block.effectiveDate ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink-muted">
            <IconCalendar className="h-3.5 w-3.5" tone="brand" />
            Effective: {block.effectiveDate}
          </span>
        ) : null}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface card-elevated">
        <table aria-label={tableLabel} className="w-full border-collapse text-left text-sm">
          <thead className="bg-navy text-xs font-semibold tracking-wider text-on-dark uppercase">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Service Lane
              </th>
              <th scope="col" className="px-5 py-3.5">
                Vessel
              </th>
              <th scope="col" className="px-5 py-3.5">
                Terminal
              </th>
              <th scope="col" className="px-5 py-3.5">
                CY Cut-off
              </th>
              <th scope="col" className="px-5 py-3.5">
                SI Cut-off
              </th>
              <th scope="col" className="px-5 py-3.5">
                ETD
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-ink">
            {schedules.map((row, index) => (
              <tr
                key={row.id ?? `${row.serviceLane}-${index}`}
                className="transition-colors even:bg-surface-muted hover:bg-brand-tint"
              >
                <td className="px-5 py-3.5">
                  <span className="inline-flex rounded-md bg-brand px-2.5 py-0.5 text-xs font-bold tracking-wide text-brand-foreground">
                    {row.serviceLane}
                  </span>
                </td>
                <td className="px-5 py-3.5 font-semibold text-ink">{row.vesselName ?? '—'}</td>
                <td className="px-5 py-3.5 text-ink-muted">{row.terminal}</td>
                <td className="px-5 py-3.5 font-mono text-xs text-ink tabular-nums">
                  {row.cyCutoff ?? '—'}
                </td>
                <td className="px-5 py-3.5 font-mono text-xs text-ink tabular-nums">
                  {row.siCutoff ?? '—'}
                </td>
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-navy tabular-nums">
                  {row.etd ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LocalChargesTariffsBlockView({
  block,
}: {
  block: LocalChargesTariffsBlock;
}): React.JSX.Element {
  const charges = block.charges ?? [];
  const currency = block.currency ?? 'USD';
  const tableLabel = block.heading ?? 'Local Charges & Tariffs';

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            Tariff Schedule
          </p>
          {block.heading ? (
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
              {block.heading}
            </h2>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-muted">
          <span className="rounded-full border border-brand-tint-border bg-brand-tint px-3 py-1 text-brand">
            Currency: {currency}
          </span>
          {block.effectiveDate ? (
            <span className="rounded-full border border-border bg-surface px-3 py-1">
              Effective: {block.effectiveDate}
            </span>
          ) : null}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface card-elevated">
        <table aria-label={tableLabel} className="w-full border-collapse text-left text-sm">
          <thead className="bg-navy text-xs font-semibold tracking-wider text-on-dark uppercase">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Charge Code
              </th>
              <th scope="col" className="px-5 py-3.5">
                Description
              </th>
              <th scope="col" className="px-5 py-3.5">
                Container Size
              </th>
              <th scope="col" className="px-5 py-3.5">
                Amount
              </th>
              <th scope="col" className="px-5 py-3.5">
                Notes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-ink">
            {charges.map((charge, index) => (
              <tr
                key={charge.id ?? `${charge.chargeCode}-${index}`}
                className="transition-colors even:bg-surface-muted hover:bg-brand-tint"
              >
                <td className="px-5 py-3.5">
                  <span className="inline-flex rounded-md border border-brand-tint-border bg-brand-tint px-2 py-0.5 font-mono text-xs font-bold text-brand">
                    {charge.chargeCode}
                  </span>
                </td>
                <td className="px-5 py-3.5 font-medium text-ink">{charge.description}</td>
                <td className="px-5 py-3.5 text-ink-muted">{charge.containerSize ?? '—'}</td>
                <td className="px-5 py-3.5 font-bold text-navy tabular-nums">
                  {charge.amount} {currency}
                </td>
                <td className="px-5 py-3.5 text-ink-muted">{charge.notes ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AdvisoryBannerBlockView({
  block,
  locale,
}: {
  block: AdvisoryBannerBlock;
  locale: string;
}): React.JSX.Element {
  const severity = block.severity ?? 'info';
  const safeHref = localizeInternalHref(sanitizeHref(block.linkHref), locale);
  const IconComponent = severity === 'info' ? IconInfo : IconAlertTriangle;

  return (
    <aside
      role={severity === 'urgent' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-4 rounded-xl border p-5 card-elevated lg:p-6',
        ADVISORY_CONTAINER_STYLES[severity],
      )}
    >
      <IconComponent className={cn('mt-0.5 h-5 w-5', ADVISORY_ICON_STYLES[severity])} />
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              'rounded-md px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase',
              ADVISORY_BADGE_STYLES[severity],
            )}
          >
            {ADVISORY_LABELS[severity]}
          </span>
          {block.effectiveDate ? (
            <span className="text-xs font-medium text-ink-subtle">
              Effective: {block.effectiveDate}
            </span>
          ) : null}
        </div>
        <h3 className="font-display text-base font-bold text-ink">{block.title}</h3>
        <p className="text-sm leading-relaxed text-ink-muted">{block.message}</p>
        {safeHref && block.linkLabel ? (
          <div className="pt-1">
            <AppLink href={safeHref} variant="inline">
              {block.linkLabel}
              <IconArrowRight className="h-3.5 w-3.5" />
            </AppLink>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function createEmbeddedShippingBlockRenderer(locale: string) {
  return function renderEmbeddedShippingBlock(
    fields: Record<string, unknown>,
    key: string,
  ): React.ReactNode {
    const blockType = fields.blockType;

    if (blockType === 'advisoryBanner') {
      return (
        <AdvisoryBannerBlockView
          key={key}
          block={fields as unknown as AdvisoryBannerBlock}
          locale={locale}
        />
      );
    }
    if (blockType === 'localOffices') {
      return <LocalOfficesBlockView key={key} block={fields as unknown as LocalOfficesBlock} />;
    }
    if (blockType === 'schedulesCutoffs') {
      return (
        <SchedulesCutoffsBlockView key={key} block={fields as unknown as SchedulesCutoffsBlock} />
      );
    }
    if (blockType === 'localChargesTariffs') {
      return (
        <LocalChargesTariffsBlockView
          key={key}
          block={fields as unknown as LocalChargesTariffsBlock}
        />
      );
    }
    return null;
  };
}

function RichContentBlockView({
  block,
  locale,
}: {
  block: RichContentBlock;
  locale: string;
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6 card-elevated lg:p-8">
      {block.heading ? (
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">{block.heading}</h2>
      ) : null}
      <div className="max-w-3xl">
        <RichText content={block.body} renderBlock={createEmbeddedShippingBlockRenderer(locale)} />
      </div>
    </section>
  );
}

/**
 * Renders Payload Lexical `content` with support for embedded shipping blocks.
 */
export function PageRichText({
  className,
  content,
  locale,
}: PageRichTextProps): React.JSX.Element | null {
  return (
    <RichText
      className={className}
      content={content}
      renderBlock={createEmbeddedShippingBlockRenderer(locale)}
    />
  );
}

/**
 * Renders the modular shipping `layout` blocks attached to a published CMS `Page`.
 */
export function PageBlocks({ blocks, locale }: PageBlocksProps): React.JSX.Element | null {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-12">
      {blocks.map((block, index) => {
        const key = block.id ?? `${block.blockType}-${index}`;
        switch (block.blockType) {
          case 'hero':
            return <HeroBlockView key={key} block={block} locale={locale} />;
          case 'serviceGrid':
            return <ServiceGridBlockView key={key} block={block} locale={locale} />;
          case 'localOffices':
            return <LocalOfficesBlockView key={key} block={block} />;
          case 'schedulesCutoffs':
            return <SchedulesCutoffsBlockView key={key} block={block} />;
          case 'localChargesTariffs':
            return <LocalChargesTariffsBlockView key={key} block={block} />;
          case 'advisoryBanner':
            return <AdvisoryBannerBlockView key={key} block={block} locale={locale} />;
          case 'richContent':
            return <RichContentBlockView key={key} block={block} locale={locale} />;
        }
      })}
    </div>
  );
}
