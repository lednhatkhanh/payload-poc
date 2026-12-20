'use client';

import type { Navigation, SiteSetting } from '@repo/payload-types';
import { AppLink, BrandButton, IconGlobe, IconShip, ResponsiveMedia } from '@repo/ui';
import { useRouter } from 'next/navigation';
import type React from 'react';
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  localizeInternalHref,
  type SupportedLocale,
} from '../lib/locales.ts';
import { LocaleSwitcher } from './LocaleSwitcher.tsx';

type NavEntry = {
  href: string;
  key: string;
  label: string;
};

const CORE_FALLBACK_LABELS: Record<
  'local-information' | 'newsroom' | 'contact-us',
  Record<SupportedLocale, string>
> = {
  'local-information': {
    en: 'Local Information',
    vi: 'Thông tin địa phương',
    ja: '各国ローカル情報',
  },
  newsroom: {
    en: 'Newsroom',
    vi: 'Tin tức',
    ja: 'ニュースルーム',
  },
  'contact-us': {
    en: 'Contact Us',
    vi: 'Liên hệ',
    ja: 'お問い合わせ',
  },
};

const FOOTER_REGIONS = [
  { label: 'Asia Pacific', slug: 'sg' },
  { label: 'Vietnam', slug: 'vn' },
  { label: 'Japan', slug: 'jp' },
  { label: 'Europe (Germany)', slug: 'de' },
] as const;

function normalizeNavPath(href: string): string {
  const withoutHash = href.split('#')[0] ?? href;
  const withoutQuery = withoutHash.split('?')[0] ?? withoutHash;
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

function resolvePrimaryNavItems(
  navigation: Navigation | null | undefined,
  locale: string,
): NavEntry[] {
  const activeLocale: SupportedLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  const basePath = `/${activeLocale}`;
  const seenPaths = new Set<string>();
  const resolved: NavEntry[] = [];

  for (const item of navigation?.items ?? []) {
    const localizedHref = localizeInternalHref(item.href, activeLocale);
    if (!localizedHref) {
      continue;
    }
    const normalizedPath = normalizeNavPath(localizedHref);
    if (seenPaths.has(normalizedPath)) {
      continue;
    }
    seenPaths.add(normalizedPath);
    resolved.push({
      href: localizedHref,
      key: item.id ?? normalizedPath,
      label: item.label,
    });
  }

  const fallbackCoreItems: NavEntry[] = [
    {
      href: `${basePath}/local-information`,
      key: 'fallback-local-information',
      label: CORE_FALLBACK_LABELS['local-information'][activeLocale],
    },
    {
      href: `${basePath}/newsroom`,
      key: 'fallback-newsroom',
      label: CORE_FALLBACK_LABELS.newsroom[activeLocale],
    },
    {
      href: `${basePath}/contact-us`,
      key: 'fallback-contact-us',
      label: CORE_FALLBACK_LABELS['contact-us'][activeLocale],
    },
  ];

  for (const coreItem of fallbackCoreItems) {
    const normalizedPath = normalizeNavPath(coreItem.href);
    if (!seenPaths.has(normalizedPath)) {
      seenPaths.add(normalizedPath);
      resolved.push(coreItem);
    }
  }

  return resolved;
}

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
  const router = useRouter();
  const basePath = `/${locale}`;
  const primaryNavItems = resolvePrimaryNavItems(navigation, locale);

  const quickActions = [
    { label: 'Price', href: `${basePath}/contact-us/contact-our-sales-team` },
    { label: 'Book', href: `${basePath}/contact-us/contact-our-sales-team` },
    { label: 'Track', href: `${basePath}#track` },
    { label: 'Schedule', href: `${basePath}/services` },
  ] as const;

  function handleTrackCargo(): void {
    if (onQuickAction) {
      onQuickAction();
      return;
    }

    const trackSection = document.getElementById('track');
    if (trackSection) {
      trackSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const quickOpsInput = document.getElementById('quick-ops-input');
      if (quickOpsInput instanceof HTMLInputElement) {
        quickOpsInput.focus();
      }
      return;
    }

    router.push(`${basePath}#track`);
  }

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
                {quickActions.map((action) => (
                  <AppLink key={action.label} href={action.href} variant="action-dark">
                    {action.label}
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
              {primaryNavItems.map((item) => (
                <AppLink key={item.key} href={item.href} variant="nav">
                  {item.label}
                </AppLink>
              ))}
              <BrandButton size="md" variant="primary" onPress={handleTrackCargo}>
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
              <li>Payload CMS 3.x + PostgreSQL 18</li>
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
