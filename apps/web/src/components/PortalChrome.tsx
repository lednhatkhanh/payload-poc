'use client';

import type { Navigation, SiteSetting } from '@repo/payload-types';
import { AppLink, BrandButton, IconGlobe, IconShip, ResponsiveMedia } from '@repo/ui';
import type React from 'react';
import { LocaleSwitcher } from './LocaleSwitcher.tsx';

const QUICK_ACTIONS = ['Price', 'Book', 'Track', 'Schedule'] as const;

const FOOTER_REGIONS = [
  { label: 'Asia Pacific', slug: 'sg' },
  { label: 'Vietnam', slug: 'vn' },
  { label: 'Japan', slug: 'jp' },
  { label: 'Europe (Germany)', slug: 'de' },
] as const;

export type PortalChromeProps = {
  children: React.ReactNode;
  locale: string;
  navigation?: Navigation | null;
  onQuickAction?: () => void;
  siteSettings?: SiteSetting | null;
};

/**
 * Shared Maritime Editorial Portal header, utility bar, and structured midnight-navy footer.
 */
export function PortalChrome({
  children,
  locale,
  navigation,
  onQuickAction,
  siteSettings,
}: PortalChromeProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const customNavItems = navigation?.items ?? [];
  const hasContactNav = customNavItems.some((item) => item.href.includes('/contact-us'));

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted text-ink">
      <header className="sticky top-0 z-40">
        <div className="border-b border-border-dark bg-navy text-on-dark">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-6 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-on-dark-muted">
              <IconGlobe className="h-3.5 w-3.5" tone="brand-light" />
              <span>
                {siteSettings?.tagline ?? 'Unified global corporate portal & 26 country operations'}
              </span>
            </span>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-1 sm:flex">
                {QUICK_ACTIONS.map((action) => (
                  <AppLink
                    key={action}
                    href={`${basePath}#${action.toLowerCase()}`}
                    variant="action-dark"
                  >
                    {action}
                  </AppLink>
                ))}
              </div>
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-border-on-dark sm:block" />
              <LocaleSwitcher locale={locale} tone="dark" />
            </div>
          </div>
        </div>

        <div className="border-b border-border bg-glass-light backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
            <AppLink href={basePath} variant="nav">
              <span className="flex items-center gap-3">
                {siteSettings?.logo && typeof siteSettings.logo === 'object' ? (
                  <ResponsiveMedia
                    className="h-9 w-9 shrink-0"
                    fallbackAlt={siteSettings.siteTitle}
                    media={siteSettings.logo}
                    preferredSize="thumbnail"
                    priority
                    sizes="36px"
                    variant="logo"
                  />
                ) : (
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-xs font-extrabold tracking-tight text-brand-foreground shadow-xs">
                    ONE
                  </span>
                )}
                <span className="flex flex-col leading-tight">
                  <span className="font-display text-base font-bold tracking-tight text-ink">
                    {siteSettings?.siteTitle ?? 'ONE Global Shipping Portal'}
                  </span>
                  <span className="hidden text-xs font-medium text-ink-subtle sm:block">
                    Ocean Network Express POC
                  </span>
                </span>
              </span>
            </AppLink>

            <nav aria-label="Primary" className="flex flex-wrap items-center gap-5 lg:gap-7">
              <AppLink href={`${basePath}/local-information`} variant="nav">
                Local Information
              </AppLink>
              <AppLink href={`${basePath}/newsroom`} variant="nav">
                Newsroom
              </AppLink>
              {!hasContactNav ? (
                <AppLink href={`${basePath}/contact-us`} variant="nav">
                  Contact Us
                </AppLink>
              ) : null}
              {customNavItems.map((item) => (
                <AppLink key={item.id ?? item.href} href={item.href} variant="nav">
                  {item.label}
                </AppLink>
              ))}
              <BrandButton size="md" variant="primary" onPress={onQuickAction}>
                <IconShip className="h-4 w-4" />
                Track Cargo
              </BrandButton>
            </nav>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>

      <footer className="mt-auto border-t border-border-dark bg-navy text-on-dark">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-xs font-extrabold tracking-tight text-brand-foreground">
                ONE
              </span>
              <span className="font-display text-base font-bold tracking-tight text-on-dark">
                ONE Global Portal
              </span>
            </div>
            <p className="text-sm leading-relaxed text-on-dark-muted">
              Consolidating 1 Global corporate portal and 26 Country Local Information portals onto
              a single TypeScript platform powered by Payload CMS and Next.js 16.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-on-dark-subtle uppercase">
              Quick Portals
            </h2>
            <ul className="flex flex-col gap-2.5">
              <li>
                <AppLink href={basePath} variant="footer">
                  Global Homepage
                </AppLink>
              </li>
              <li>
                <AppLink href={`${basePath}/local-information`} variant="footer">
                  Local Information Directory
                </AppLink>
              </li>
              <li>
                <AppLink href={`${basePath}/newsroom`} variant="footer">
                  Unified Newsroom
                </AppLink>
              </li>
              <li>
                <AppLink href={`${basePath}/services`} variant="footer">
                  Global Liner Services
                </AppLink>
              </li>
              <li>
                <AppLink href={`${basePath}/contact-us`} variant="footer">
                  Contact Us
                </AppLink>
              </li>
              <li>
                <AppLink href={`${basePath}/contact-us/contact-our-sales-team`} variant="footer">
                  Contact Our Sales Team
                </AppLink>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-on-dark-subtle uppercase">
              Featured Country Portals
            </h2>
            <ul className="flex flex-col gap-2.5">
              {FOOTER_REGIONS.map((region) => (
                <li key={region.slug}>
                  <AppLink href={`${basePath}/local-information/${region.slug}`} variant="footer">
                    {region.label}
                  </AppLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-on-dark-subtle uppercase">
              Platform Architecture
            </h2>
            <ul className="flex flex-col gap-2 text-sm text-on-dark-muted">
              <li>Next.js 16 App Router</li>
              <li>Payload CMS 3.x + PostgreSQL 17</li>
              <li>React Aria Accessible Primitives</li>
              <li>Tailwind CSS v4 Design System</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border-dark bg-navy-elevated">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-on-dark-subtle">
            <span>ONE-Inspired Shipping Portal POC • Multi-Tenant Architecture</span>
            <span>English • Tiếng Việt • 日本語</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
