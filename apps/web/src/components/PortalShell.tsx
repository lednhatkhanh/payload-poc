'use client';

import type { Page } from '@repo/payload-types';
import { AppLink, BrandButton } from '@repo/ui';
import type React from 'react';

export type PortalShellProps = {
  locale: string;
  onQuickAction?: () => void;
  pages?: Page[];
  starterPage: Page | null;
};

const QUICK_ACTIONS = ['Price', 'Book', 'Track', 'Schedule'] as const;

/**
 * Light-themed ONE Line inspired shipping portal shell rendered across the Web storefront.
 */
export function PortalShell({
  locale,
  onQuickAction,
  pages = [],
  starterPage,
}: PortalShellProps): React.JSX.Element {
  const basePath = `/${locale}`;

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="border-b border-border bg-surface">
        <div className="border-b border-border bg-surface-muted">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-2">
            <span className="text-xs font-medium text-ink-muted">
              Global &amp; 26 Country Portals • Consolidated on Payload CMS
            </span>
            <div className="flex items-center gap-1">
              {QUICK_ACTIONS.map((action) => (
                <AppLink key={action} href={`${basePath}#${action.toLowerCase()}`} variant="action">
                  {action}
                </AppLink>
              ))}
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <AppLink href={basePath} variant="nav">
            <span className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-xs font-bold tracking-wider text-brand-foreground">
                ONE
              </span>
              <span className="text-base font-bold tracking-tight text-ink">
                Ocean Network Portal
              </span>
            </span>
          </AppLink>

          <nav aria-label="Primary" className="flex items-center gap-6">
            <AppLink href={`${basePath}/local-information`} variant="nav">
              Local Information
            </AppLink>
            <AppLink href={`${basePath}/newsroom`} variant="nav">
              Newsroom
            </AppLink>
            <BrandButton variant="primary" onPress={onQuickAction}>
              Track Cargo
            </BrandButton>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-6 py-12">
        <section className="rounded-xl border border-brand-tint-border bg-brand-tint p-8">
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            Live CMS Document • Locale: {locale.toUpperCase()}
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">
            {starterPage ? starterPage.title : 'ONE Global Shipping Portal'}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-ink-muted">
            {starterPage?.summary
              ? starterPage.summary
              : 'No published starter page found in CMS yet. Create and publish a "home" page in Payload Admin to see live updates here.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <BrandButton variant="primary" onPress={onQuickAction}>
              Find Vessel Schedule
            </BrandButton>
            <AppLink href={`${basePath}/local-information`} variant="inline">
              Explore Local Information Portals
            </AppLink>
          </div>
        </section>

        {pages.length > 0 ? (
          <section aria-label="Published CMS pages" className="grid gap-4 md:grid-cols-3">
            {pages.map((page) => (
              <article key={page.id} className="rounded-lg border border-border bg-surface p-5">
                <p className="text-xs font-semibold tracking-wide text-brand uppercase">
                  /{page.slug}
                </p>
                <h2 className="mt-2 text-lg font-semibold text-ink">{page.title}</h2>
                {page.summary ? (
                  <p className="mt-2 text-sm text-ink-muted">{page.summary}</p>
                ) : null}
              </article>
            ))}
          </section>
        ) : null}
      </main>

      <footer className="border-t border-border bg-surface-muted">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-ink-subtle">
          <span>ONE-Inspired Shipping Portal POC • Next.js 16 + Payload 3.x + React Aria</span>
          <span>Brand Token: #BD0F72</span>
        </div>
      </footer>
    </div>
  );
}
