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
import { AppLink, cn, ResponsiveMedia } from '@repo/ui';
import type React from 'react';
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

const ADVISORY_CONTAINER_STYLES: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'border-brand-tint-border bg-brand-tint text-ink',
  warning: 'border-warning bg-warning-tint text-ink',
  urgent: 'border-danger bg-danger-tint text-ink',
};

const ADVISORY_BADGE_STYLES: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'bg-brand text-brand-foreground',
  warning: 'bg-warning text-brand-foreground',
  urgent: 'bg-danger text-brand-foreground',
};

const ADVISORY_LABELS: Record<AdvisoryBannerBlock['severity'], string> = {
  info: 'Advisory',
  warning: 'Warning',
  urgent: 'Urgent',
};

function HeroBlockView({ block }: { block: HeroBlock }): React.JSX.Element {
  const safeHref = sanitizeHref(block.ctaHref);

  return (
    <section className="rounded-xl border border-brand-tint-border bg-brand-tint p-8">
      {block.eyebrow ? (
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">{block.eyebrow}</p>
      ) : null}
      <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">{block.heading}</h2>
      {block.subheading ? (
        <p className="mt-3 max-w-2xl text-base text-ink-muted">{block.subheading}</p>
      ) : null}
      {safeHref && block.ctaLabel ? (
        <div className="mt-6">
          <AppLink href={safeHref} variant="action">
            {block.ctaLabel}
          </AppLink>
        </div>
      ) : null}
      {block.media && typeof block.media === 'object' ? (
        <ResponsiveMedia
          className="h-64"
          figureClassName="mt-6"
          media={block.media}
          preferredSize="hero"
          showCaption
          sizes="(min-width: 1280px) 1088px, 100vw"
          variant="hero-brand"
        />
      ) : null}
    </section>
  );
}

function ServiceGridBlockView({ block }: { block: ServiceGridBlock }): React.JSX.Element {
  const services = block.services ?? [];

  return (
    <section className="flex flex-col gap-5">
      {block.heading || block.description ? (
        <header className="flex flex-col gap-1">
          {block.heading ? (
            <h2 className="text-2xl font-bold tracking-tight text-ink">{block.heading}</h2>
          ) : null}
          {block.description ? <p className="text-sm text-ink-muted">{block.description}</p> : null}
        </header>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {services.map((service, index) => {
          const safeHref = sanitizeHref(service.href);
          return (
            <article
              key={service.id ?? `${service.title}-${index}`}
              className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5"
            >
              {service.media && typeof service.media === 'object' ? (
                <ResponsiveMedia
                  className="h-36"
                  media={service.media}
                  preferredSize="card"
                  sizes="(min-width: 768px) 360px, 100vw"
                  variant="card"
                />
              ) : null}
              {service.code ? (
                <span className="w-fit rounded bg-brand-tint px-2 py-0.5 text-xs font-semibold text-brand uppercase">
                  {service.code}
                </span>
              ) : null}
              <h3 className="text-lg font-semibold text-ink">
                {safeHref ? (
                  <AppLink href={safeHref} variant="inline">
                    {service.title}
                  </AppLink>
                ) : (
                  service.title
                )}
              </h3>
              {service.description ? (
                <p className="text-sm text-ink-muted">{service.description}</p>
              ) : null}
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
    <section className="flex flex-col gap-4">
      {block.heading ? (
        <h2 className="text-2xl font-bold tracking-tight text-ink">{block.heading}</h2>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {offices.map((office, index) => {
          const phoneHref = office.phone ? `tel:${office.phone.replace(/[^\d+]/g, '')}` : null;
          const emailHref = office.email ? `mailto:${office.email}` : null;
          return (
            <article
              key={office.id ?? `${office.officeName}-${index}`}
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-ink">{office.officeName}</h3>
                {office.city ? (
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-muted">
                    {office.city}
                  </span>
                ) : null}
              </div>
              <p className="text-sm text-ink-muted">{office.address}</p>
              <dl className="mt-2 flex flex-col gap-1 border-t border-border pt-3 text-sm">
                {office.phone && phoneHref ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <dt className="font-medium text-ink-subtle">Phone:</dt>
                    <dd>
                      <AppLink href={phoneHref} variant="inline">
                        {office.phone}
                      </AppLink>
                    </dd>
                  </div>
                ) : null}
                {office.email && emailHref ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <dt className="font-medium text-ink-subtle">Email:</dt>
                    <dd>
                      <AppLink href={emailHref} variant="inline">
                        {office.email}
                      </AppLink>
                    </dd>
                  </div>
                ) : null}
                {office.hours ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <dt className="font-medium text-ink-subtle">Hours:</dt>
                    <dd className="text-ink">{office.hours}</dd>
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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {block.heading ? (
          <h2 className="text-2xl font-bold tracking-tight text-ink">{block.heading}</h2>
        ) : null}
        {block.effectiveDate ? (
          <span className="text-xs font-medium text-ink-subtle">
            Effective: {block.effectiveDate}
          </span>
        ) : null}
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table aria-label={tableLabel} className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-surface-muted text-xs font-semibold text-ink-muted uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                Service Lane
              </th>
              <th scope="col" className="px-4 py-3">
                Vessel
              </th>
              <th scope="col" className="px-4 py-3">
                Terminal
              </th>
              <th scope="col" className="px-4 py-3">
                CY Cut-off
              </th>
              <th scope="col" className="px-4 py-3">
                SI Cut-off
              </th>
              <th scope="col" className="px-4 py-3">
                ETD
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-ink">
            {schedules.map((row, index) => (
              <tr key={row.id ?? `${row.serviceLane}-${index}`}>
                <td className="px-4 py-3 font-semibold text-brand">{row.serviceLane}</td>
                <td className="px-4 py-3">{row.vesselName ?? '—'}</td>
                <td className="px-4 py-3">{row.terminal}</td>
                <td className="px-4 py-3">{row.cyCutoff ?? '—'}</td>
                <td className="px-4 py-3">{row.siCutoff ?? '—'}</td>
                <td className="px-4 py-3">{row.etd ?? '—'}</td>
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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {block.heading ? (
          <h2 className="text-2xl font-bold tracking-tight text-ink">{block.heading}</h2>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-ink-subtle">
          <span>Currency: {currency}</span>
          {block.effectiveDate ? <span>Effective: {block.effectiveDate}</span> : null}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table aria-label={tableLabel} className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-surface-muted text-xs font-semibold text-ink-muted uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                Charge Code
              </th>
              <th scope="col" className="px-4 py-3">
                Description
              </th>
              <th scope="col" className="px-4 py-3">
                Container Size
              </th>
              <th scope="col" className="px-4 py-3">
                Amount
              </th>
              <th scope="col" className="px-4 py-3">
                Notes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-ink">
            {charges.map((charge, index) => (
              <tr key={charge.id ?? `${charge.chargeCode}-${index}`}>
                <td className="px-4 py-3 font-semibold text-brand">{charge.chargeCode}</td>
                <td className="px-4 py-3">{charge.description}</td>
                <td className="px-4 py-3">{charge.containerSize ?? '—'}</td>
                <td className="px-4 py-3 font-medium">
                  {charge.amount} {currency}
                </td>
                <td className="px-4 py-3 text-ink-muted">{charge.notes ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AdvisoryBannerBlockView({ block }: { block: AdvisoryBannerBlock }): React.JSX.Element {
  const severity = block.severity ?? 'info';
  const safeHref = sanitizeHref(block.linkHref);

  return (
    <aside
      role={severity === 'urgent' ? 'alert' : 'status'}
      className={cn('rounded-lg border p-5', ADVISORY_CONTAINER_STYLES[severity])}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'rounded px-2 py-0.5 text-xs font-semibold uppercase',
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
      <h3 className="mt-2 text-base font-semibold text-ink">{block.title}</h3>
      <p className="mt-1 text-sm text-ink-muted">{block.message}</p>
      {safeHref && block.linkLabel ? (
        <div className="mt-3">
          <AppLink href={safeHref} variant="inline">
            {block.linkLabel}
          </AppLink>
        </div>
      ) : null}
    </aside>
  );
}

function renderEmbeddedShippingBlock(
  fields: Record<string, unknown>,
  key: string,
): React.ReactNode {
  const blockType = fields.blockType;

  if (blockType === 'advisoryBanner') {
    return <AdvisoryBannerBlockView key={key} block={fields as unknown as AdvisoryBannerBlock} />;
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
}

function RichContentBlockView({ block }: { block: RichContentBlock }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
      {block.heading ? (
        <h2 className="text-2xl font-bold tracking-tight text-ink">{block.heading}</h2>
      ) : null}
      <RichText content={block.body} renderBlock={renderEmbeddedShippingBlock} />
    </section>
  );
}

/**
 * Renders Payload Lexical `content` with support for embedded shipping blocks.
 */
export function PageRichText({
  className,
  content,
  locale: _locale,
}: PageRichTextProps): React.JSX.Element | null {
  return (
    <RichText className={className} content={content} renderBlock={renderEmbeddedShippingBlock} />
  );
}

/**
 * Renders the modular shipping `layout` blocks attached to a published CMS `Page`.
 */
export function PageBlocks({ blocks, locale: _locale }: PageBlocksProps): React.JSX.Element | null {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-8">
      {blocks.map((block, index) => {
        const key = block.id ?? `${block.blockType}-${index}`;
        switch (block.blockType) {
          case 'hero':
            return <HeroBlockView key={key} block={block} />;
          case 'serviceGrid':
            return <ServiceGridBlockView key={key} block={block} />;
          case 'localOffices':
            return <LocalOfficesBlockView key={key} block={block} />;
          case 'schedulesCutoffs':
            return <SchedulesCutoffsBlockView key={key} block={block} />;
          case 'localChargesTariffs':
            return <LocalChargesTariffsBlockView key={key} block={block} />;
          case 'advisoryBanner':
            return <AdvisoryBannerBlockView key={key} block={block} />;
          case 'richContent':
            return <RichContentBlockView key={key} block={block} />;
        }
      })}
    </div>
  );
}
