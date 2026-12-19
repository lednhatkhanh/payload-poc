'use client';

import { AppLink, cn, IconArrowRight, IconCompass, IconGlobe, IconSearch } from '@repo/ui';
import type React from 'react';
import { useState } from 'react';
import type { RegionGroup } from '../lib/regions.ts';

export type LocalInformationDirectoryProps = {
  locale: string;
  regionGroups: readonly RegionGroup[];
};

const ALL_REGIONS = 'all';

/**
 * Displays the 7-region Local Information directory with aerial port hero,
 * interactive region filter pills, and country search.
 */
export function LocalInformationDirectory({
  locale,
  regionGroups,
}: LocalInformationDirectoryProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const totalCountries = regionGroups.reduce((sum, group) => sum + group.countries.length, 0);
  const [selectedRegion, setSelectedRegion] = useState<string>(ALL_REGIONS);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleRegions = regionGroups
    .filter((region) => selectedRegion === ALL_REGIONS || region.key === selectedRegion)
    .map((region) => ({
      ...region,
      countries: normalizedQuery
        ? region.countries.filter(
            (country) =>
              country.name.toLowerCase().includes(normalizedQuery) ||
              country.slug.toLowerCase().includes(normalizedQuery) ||
              (country.countryCode?.toLowerCase().includes(normalizedQuery) ?? false),
          )
        : region.countries,
    }));

  return (
    <main className="flex flex-1 flex-col">
      {/* Full-bleed Aerial Container Port Banner */}
      <section className="relative hero-compact-min-h overflow-hidden bg-navy text-on-dark">
        {/* oxlint-disable-next-line nextjs/no-img-element -- Decorative real aerial container terminal photograph */}
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center"
          decoding="sync"
          fetchPriority="high"
          src="/images/hero-local-directory.jpg"
        />
        <div aria-hidden="true" className="absolute inset-0 hero-scrim" />

        <div className="relative mx-auto flex max-w-7xl flex-col justify-center px-6 pt-14 pb-20 lg:pt-18 lg:pb-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-border-on-dark bg-glass-dark px-3.5 py-1 text-xs font-semibold tracking-wider text-on-dark uppercase backdrop-blur-sm">
              <IconGlobe className="h-3.5 w-3.5" tone="brand-light" />
              Local Information Directory • {totalCountries} Country Portals
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-on-dark sm:text-5xl">
              Regional &amp; Country Portals
            </h1>
            <p className="mt-3 text-base leading-relaxed text-on-dark-muted">
              Select a country below to view local vessel cut-offs, office contacts, tariffs,
              advisories, and forms. Language selection ({locale.toUpperCase()}) stays independent
              from your country portal.
            </p>
          </div>
        </div>
      </section>

      {/* Elevated Filter & Search Bar */}
      <section
        aria-label="Filter regions and countries"
        className="relative z-10 mx-auto -mt-10 w-full max-w-7xl px-6"
      >
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 card-elevated-hover lg:flex-row lg:items-center lg:justify-between lg:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedRegion(ALL_REGIONS)}
              className={cn(
                'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                selectedRegion === ALL_REGIONS
                  ? 'bg-brand text-brand-foreground shadow-xs'
                  : 'border border-border bg-surface-muted text-ink-muted hover:border-brand hover:text-brand',
              )}
            >
              All Regions
            </button>
            {regionGroups.map((region) => {
              const isSelected = selectedRegion === region.key;
              return (
                <button
                  key={region.key}
                  type="button"
                  onClick={() => setSelectedRegion(region.key)}
                  className={cn(
                    'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    isSelected
                      ? 'bg-brand text-brand-foreground shadow-xs'
                      : 'border border-border bg-surface-muted text-ink-muted hover:border-brand hover:text-brand',
                  )}
                >
                  {region.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <IconSearch
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              tone="subtle"
            />
            <input
              aria-label="Search country"
              type="search"
              placeholder="Search country or ISO code..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-lg border border-border-strong bg-surface py-2 pr-3 pl-9 text-sm text-ink transition-all outline-none placeholder:text-ink-subtle focus:border-brand focus-visible:ring-2 focus-visible:ring-brand/20"
            />
          </div>
        </div>
      </section>

      {/* Regional Directory Grid */}
      <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-12 md:grid-cols-2">
        {visibleRegions.map((region) => (
          <section
            key={region.key}
            aria-labelledby={`region-${region.key}`}
            className="flex flex-col rounded-2xl border border-border bg-surface p-6 card-elevated"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
                  <IconCompass className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id={`region-${region.key}`}
                    className="font-display text-xl font-bold tracking-tight text-ink"
                  >
                    {region.label}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{region.summary}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-muted tabular-nums">
                {region.countries.length}
              </span>
            </div>

            {region.countries.length > 0 ? (
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {region.countries.map((country) => (
                  <li key={country.id}>
                    <AppLink href={`${basePath}/local-information/${country.slug}`} variant="card">
                      <span className="group flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm font-semibold text-ink transition-all hover:border-brand hover:bg-brand-tint hover:text-brand">
                        <span className="truncate">{country.name}</span>
                        <span className="flex shrink-0 items-center gap-2">
                          {country.countryCode ? (
                            <span className="rounded-md border border-brand-tint-border bg-surface px-1.5 py-0.5 font-mono text-xs font-bold text-brand">
                              {country.countryCode}
                            </span>
                          ) : null}
                          <IconArrowRight className="h-3.5 w-3.5" tone="arrow-hover" />
                        </span>
                      </span>
                    </AppLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-subtle">
                {normalizedQuery
                  ? `No countries in ${region.label} match "${searchQuery.trim()}".`
                  : 'No country portals seeded in this region yet.'}
              </p>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
