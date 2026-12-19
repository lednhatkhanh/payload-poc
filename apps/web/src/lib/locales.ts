export const SUPPORTED_LOCALES = ['en', 'vi', 'ja'] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = 'en';

export type LocaleOption = {
  code: SupportedLocale;
  label: string;
  nativeLabel: string;
};

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'vi', label: 'Vietnamese', nativeLabel: 'Tiếng Việt' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語' },
];

/**
 * Type guard checking whether a route locale segment is one of `en`, `vi`, or `ja`.
 */
export function isSupportedLocale(value: string): value is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Rewrites a URL pathname to the target locale while keeping country tenant slugs intact.
 */
export function buildLocalizedPath(pathname: string, targetLocale: SupportedLocale): string {
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const segments = normalized.split('/').filter(Boolean);

  if (segments.length === 0) {
    return `/${targetLocale}`;
  }

  const first = segments[0] ?? '';
  if (isSupportedLocale(first)) {
    const rest = segments.slice(1);
    return rest.length > 0 ? `/${targetLocale}/${rest.join('/')}` : `/${targetLocale}`;
  }

  return `/${targetLocale}/${segments.join('/')}`;
}

/**
 * Normalizes an internal CMS href to the active locale while preserving query strings, hashes,
 * and safe external/protocol links (`http:`, `https:`, `mailto:`, `tel:`, `#...`).
 * Rejects unsafe schemes (`javascript:`, `data:`) and protocol-relative URLs (`//...`).
 */
export function localizeInternalHref(
  href: string | null | undefined,
  locale: string,
): string | null {
  if (!href) {
    return null;
  }

  const trimmed = href.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('#')) {
    return trimmed;
  }

  if (trimmed.startsWith('//')) {
    return null;
  }

  if (trimmed.startsWith('/')) {
    const hashIndex = trimmed.indexOf('#');
    const hash = hashIndex >= 0 ? trimmed.slice(hashIndex) : '';
    const withoutHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;

    const queryIndex = withoutHash.indexOf('?');
    const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
    const pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;

    const activeLocale: SupportedLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
    return `${buildLocalizedPath(pathname, activeLocale)}${query}${hash}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}
