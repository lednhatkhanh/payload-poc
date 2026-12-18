'use client';

import { AppLink } from '@repo/ui';
import type React from 'react';
import type { RegionGroup } from '../lib/regions.ts';

export type LocalInformationDirectoryProps = {
  locale: string;
  regionGroups: readonly RegionGroup[];
};

/**
 * Displays the 7-region Local Information directory linking to each Country tenant portal.
 */
export function LocalInformationDirectory({
  locale,
  regionGroups,
}: LocalInformationDirectoryProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const totalCountries = regionGroups.reduce((sum, group) => sum + group.countries.length, 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-6 py-12">
      <section className="rounded-xl border border-brand-tint-border bg-brand-tint p-8">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">
          Local Information Directory • {totalCountries} Country Portals
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">
          Regional &amp; Country Portals
        </h1>
        <p className="mt-3 max-w-2xl text-base text-ink-muted">
          Select a country below to view local vessel cut-offs, office contacts, tariffs,
          advisories, and forms. Language selection ({locale.toUpperCase()}) stays independent from
          your country portal.
        </p>
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        {regionGroups.map((region) => (
          <section
            key={region.key}
            aria-labelledby={`region-${region.key}`}
            className="rounded-xl border border-border bg-surface p-6"
          >
            <div className="border-b border-border pb-3">
              <h2 id={`region-${region.key}`} className="text-xl font-bold text-ink">
                {region.label}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">{region.summary}</p>
            </div>

            {region.countries.length > 0 ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {region.countries.map((country) => (
                  <li key={country.id}>
                    <AppLink
                      href={`${basePath}/local-information/${country.slug}`}
                      variant="action"
                    >
                      <span className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium text-ink">
                        <span>{country.name}</span>
                        {country.countryCode ? (
                          <span className="rounded bg-brand-tint px-1.5 py-0.5 text-xs font-semibold text-brand">
                            {country.countryCode}
                          </span>
                        ) : null}
                      </span>
                    </AppLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-ink-subtle">
                No country portals seeded in this region yet.
              </p>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
