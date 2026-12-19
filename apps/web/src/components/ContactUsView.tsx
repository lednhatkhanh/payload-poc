'use client';

import type { Form, SiteSetting, Tenant } from '@repo/payload-types';
import {
  AppLink,
  IconArrowRight,
  IconBuilding,
  IconClock,
  IconGlobe,
  IconMail,
  IconPhone,
  IconSearch,
} from '@repo/ui';
import type React from 'react';
import { useState } from 'react';
import { DynamicForm } from './DynamicForm.tsx';

export type ContactUsViewProps = {
  forms?: Form[];
  locale: string;
  siteSettings?: SiteSetting | null;
  tenants: Tenant[];
};

/**
 * Contact Us routing hub inspired by `one-line.com/en/contact-us`, pairing Customer Service and
 * Sales routing cards on the left with a searchable Local Information Offices directory on the right.
 */
export function ContactUsView({
  forms = [],
  locale,
  siteSettings,
  tenants,
}: ContactUsViewProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const [searchQuery, setSearchQuery] = useState('');

  const countryTenants = tenants
    .filter((tenant) => !tenant.isGlobal && tenant.slug !== 'global')
    .sort((a, b) => a.name.localeCompare(b.name));

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleCountries = normalizedQuery
    ? countryTenants.filter(
        (tenant) =>
          tenant.name.toLowerCase().includes(normalizedQuery) ||
          tenant.slug.toLowerCase().includes(normalizedQuery) ||
          (tenant.countryCode?.toLowerCase().includes(normalizedQuery) ?? false) ||
          (tenant.region?.toLowerCase().includes(normalizedQuery) ?? false),
      )
    : countryTenants;

  const generalForms = forms.filter((form) => form.slug !== 'contact-our-sales-team');

  const supportEmail = siteSettings?.supportEmail ?? 'global.support@one-poc.example';
  const supportPhone = siteSettings?.supportPhone ?? '+65 6000 0000';
  const officeHours = siteSettings?.officeHours ?? 'Mon–Fri 08:30–17:30 SGT';

  return (
    <main className="flex flex-1 flex-col">
      {/* Compact Navy Hero */}
      <section className="border-b border-border-dark bg-navy text-on-dark">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-12 lg:py-16">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-on-dark-muted"
          >
            <AppLink href={basePath} variant="inline-dark">
              Home
            </AppLink>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-on-dark">
              Contact Us
            </span>
          </nav>

          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-border-on-dark bg-navy-elevated px-3.5 py-1 text-xs font-semibold tracking-wider text-on-dark uppercase">
              <IconGlobe className="h-3.5 w-3.5" tone="brand-light" />
              Global Support &amp; Local Offices
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-on-dark sm:text-5xl">
              How can we help you today?
            </h1>
            <p className="mt-3 text-base leading-relaxed text-on-dark-muted">
              Route existing shipment and documentation inquiries to Customer Service, reach our
              regional Sales team for quotations, or browse local offices across our network.
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Routing Hub */}
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-12">
        {/* Left Column: Customer Service & Sales Cards */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          <article className="flex flex-col gap-5 rounded-2xl border border-t-4 border-border border-t-navy bg-surface p-6 card-elevated lg:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-on-dark">
                  <IconPhone className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                    Already a customer?
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-ink">
                    Customer Service
                  </h2>
                </div>
              </div>
              <span className="rounded-md border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                Active Shipments
              </span>
            </div>

            <p className="text-sm leading-relaxed text-ink-muted">
              Get help with active bookings, Bill of Lading amendments, arrival notices, vessel
              cut-offs, demurrage, or cargo claims through your local customer service desk.
            </p>

            <dl className="grid gap-3 rounded-xl border border-border bg-surface-muted p-4 text-sm sm:grid-cols-3">
              <div className="flex items-start gap-2">
                <IconMail className="mt-0.5 h-4 w-4 shrink-0" tone="brand" />
                <div className="min-w-0">
                  <dt className="text-xs font-semibold text-ink-subtle">Email</dt>
                  <dd className="truncate font-medium text-ink">
                    <AppLink href={`mailto:${supportEmail}`} variant="inline">
                      {supportEmail}
                    </AppLink>
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <IconPhone className="mt-0.5 h-4 w-4 shrink-0" tone="brand" />
                <div>
                  <dt className="text-xs font-semibold text-ink-subtle">Phone</dt>
                  <dd className="font-medium text-ink tabular-nums">
                    <AppLink href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`} variant="inline">
                      {supportPhone}
                    </AppLink>
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <IconClock className="mt-0.5 h-4 w-4 shrink-0" tone="subtle" />
                <div>
                  <dt className="text-xs font-semibold text-ink-subtle">Hours</dt>
                  <dd className="font-medium text-ink">{officeHours}</dd>
                </div>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <AppLink href={`${basePath}/local-information`} variant="pill">
                Browse Local Portals
              </AppLink>
              <AppLink href={`${basePath}/newsroom`} variant="inline">
                Global Advisories
                <IconArrowRight className="h-3.5 w-3.5" />
              </AppLink>
            </div>
          </article>

          <article className="flex flex-col gap-5 rounded-2xl border border-t-4 border-border border-t-brand bg-surface p-6 card-elevated lg:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
                  <IconBuilding className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                    Interested in our services?
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-ink">
                    Sales
                  </h2>
                </div>
              </div>
              <span className="rounded-md border border-brand-tint-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                Quotes &amp; Pricing
              </span>
            </div>

            <p className="text-sm leading-relaxed text-ink-muted">
              Speak directly with our commercial team for ocean freight quotations, special cargo
              handling, contract inquiries, or intermodal logistics solutions.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="cta">
                Contact Sales
                <IconArrowRight className="h-4 w-4" />
              </AppLink>
              <AppLink href={`${basePath}/services`} variant="pill">
                View Services
              </AppLink>
            </div>
          </article>

          {generalForms.length > 0 ? (
            <section aria-label="General inquiry forms" className="flex flex-col gap-5 pt-2">
              {generalForms.map((form) => (
                <DynamicForm key={form.id} form={form} locale={locale} />
              ))}
            </section>
          ) : null}
        </div>

        {/* Right Column: Searchable Local Information Offices Directory */}
        <aside className="flex flex-col rounded-2xl border border-border bg-surface p-6 card-elevated lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand uppercase">
                Local Information
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-ink">
                Local Offices Directory
              </h2>
            </div>
            <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-muted tabular-nums">
              {visibleCountries.length}
            </span>
          </div>

          <div className="relative mt-4">
            <IconSearch
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              tone="subtle"
            />
            <input
              aria-label="Search country or district"
              type="search"
              placeholder="Search country or district..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-lg border border-border-strong bg-surface py-2.5 pr-3 pl-9 text-sm text-ink transition-all outline-none placeholder:text-ink-subtle focus:border-brand focus-visible:ring-2 focus-visible:ring-brand/20"
            />
          </div>

          {visibleCountries.length > 0 ? (
            <ul className="mt-4 flex max-h-96 flex-col divide-y divide-border overflow-y-auto pr-1">
              {visibleCountries.map((country) => (
                <li
                  key={country.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {country.countryCode ? (
                      <span className="shrink-0 rounded-md border border-brand-tint-border bg-brand-tint px-1.5 py-0.5 font-mono text-xs font-bold text-brand">
                        {country.countryCode}
                      </span>
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{country.name}</p>
                      {country.region ? (
                        <p className="text-xs text-ink-subtle capitalize">
                          {country.region.replace('-', ' ')}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <AppLink
                    href={`${basePath}/local-information/${country.slug}`}
                    variant="inline"
                    className="shrink-0"
                  >
                    Visit
                    <IconArrowRight className="h-3.5 w-3.5" />
                  </AppLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-subtle">
              No local offices match &ldquo;{searchQuery.trim()}&rdquo;.
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}
