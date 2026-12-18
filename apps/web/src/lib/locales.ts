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
