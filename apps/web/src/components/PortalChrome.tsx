'use client';

import type { Navigation, SiteSetting } from '@repo/payload-types';
import { AppLink, BrandButton, ResponsiveMedia } from '@repo/ui';
import type React from 'react';
import { LocaleSwitcher } from './LocaleSwitcher.tsx';

const QUICK_ACTIONS = ['Price', 'Book', 'Track', 'Schedule'] as const;

export type PortalChromeProps = {
  children: React.ReactNode;
  locale: string;
  navigation?: Navigation | null;
  onQuickAction?: () => void;
  siteSettings?: SiteSetting | null;
};

/**
 * Shared light-themed ONE Line inspired header and footer frame with React Aria navigation
 * and the accessible `LocaleSwitcher`.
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

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="border-b border-border bg-surface">
        <div className="border-b border-border bg-surface-muted">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-6 py-2">
            <span className="text-xs font-medium text-ink-muted">
              {siteSettings?.tagline ?? 'Global & 26 Country Portals • Consolidated on Payload CMS'}
            </span>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                {QUICK_ACTIONS.map((action) => (
                  <AppLink
                    key={action}
                    href={`${basePath}#${action.toLowerCase()}`}
                    variant="action"
                  >
                    {action}
                  </AppLink>
                ))}
              </div>
              <LocaleSwitcher locale={locale} />
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <AppLink href={basePath} variant="nav">
            <span className="flex items-center gap-3">
              {siteSettings?.logo && typeof siteSettings.logo === 'object' ? (
                <ResponsiveMedia
                  className="h-8 w-8"
                  fallbackAlt={siteSettings.siteTitle}
                  media={siteSettings.logo}
                  preferredSize="thumbnail"
                  priority
                  sizes="32px"
                  variant="logo"
                />
              ) : (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-xs font-bold tracking-wider text-brand-foreground">
                  ONE
                </span>
              )}
              <span className="text-base font-bold tracking-tight text-ink">
                {siteSettings?.siteTitle ?? 'Ocean Network Portal'}
              </span>
            </span>
          </AppLink>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-6">
            <AppLink href={`${basePath}/local-information`} variant="nav">
              Local Information
            </AppLink>
            <AppLink href={`${basePath}/newsroom`} variant="nav">
              Newsroom
            </AppLink>
            {customNavItems.map((item) => (
              <AppLink key={item.id ?? item.href} href={item.href} variant="nav">
                {item.label}
              </AppLink>
            ))}
            <BrandButton variant="primary" onPress={onQuickAction}>
              Track Cargo
            </BrandButton>
          </nav>
        </div>
      </header>

      {children}

      <footer className="border-t border-border bg-surface-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-6 py-6 text-xs text-ink-subtle">
          <span>ONE-Inspired Shipping Portal POC • Next.js 16 + Payload 3.x + React Aria</span>
          <span>Brand Token: #BD0F72</span>
        </div>
      </footer>
    </div>
  );
}
