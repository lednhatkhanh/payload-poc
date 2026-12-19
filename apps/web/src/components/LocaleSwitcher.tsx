'use client';

import { cn, IconChevronDown, IconGlobe } from '@repo/ui';
import { usePathname, useRouter } from 'next/navigation';
import type React from 'react';
import { Button } from 'react-aria-components/Button';
import { Label } from 'react-aria-components/Label';
import { ListBox, ListBoxItem } from 'react-aria-components/ListBox';
import { Popover } from 'react-aria-components/Popover';
import { Select, SelectValue } from 'react-aria-components/Select';
import { buildLocalizedPath, isSupportedLocale, LOCALE_OPTIONS } from '../lib/locales.ts';

export type LocaleSwitcherProps = {
  currentPath?: string;
  locale: string;
  onNavigate?: (href: string) => void;
  tone?: 'light' | 'dark';
};

/**
 * Accessible React Aria `Select` for switching between English (`en`), Vietnamese (`vi`),
 * and Japanese (`ja`) while preserving the active country portal route.
 */
export function LocaleSwitcher({
  currentPath,
  locale,
  onNavigate,
  tone = 'light',
}: LocaleSwitcherProps): React.JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const activeLocale = isSupportedLocale(locale) ? locale : 'en';
  const isDark = tone === 'dark';

  const handleChange = (key: string | number | null): void => {
    if (typeof key !== 'string' || !isSupportedLocale(key) || key === activeLocale) {
      return;
    }
    const targetHref = buildLocalizedPath(currentPath ?? pathname ?? `/${activeLocale}`, key);
    if (onNavigate) {
      onNavigate(targetHref);
      return;
    }
    router.push(targetHref);
  };

  return (
    <Select
      aria-label="Language"
      className="relative flex items-center gap-2"
      value={activeLocale}
      onChange={handleChange}
    >
      <Label
        className={cn(
          'sr-only text-xs font-medium sm:not-sr-only',
          isDark ? 'text-on-dark-muted' : 'text-ink-muted',
        )}
      >
        Language
      </Label>
      <Button
        className={cn(
          'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          isDark
            ? 'border-border-on-dark bg-navy-elevated text-on-dark hover:border-brand-tint-border hover:bg-navy-soft'
            : 'border-border-strong bg-surface text-ink hover:border-brand',
        )}
      >
        <IconGlobe className="h-3.5 w-3.5" />
        <SelectValue />
        <IconChevronDown className="h-3 w-3" tone="subtle" />
      </Button>
      <Popover className="z-50 min-w-40 rounded-xl border border-border bg-surface p-1.5 card-elevated-hover">
        <ListBox items={LOCALE_OPTIONS} className="outline-none">
          {(item) => (
            <ListBoxItem
              id={item.code}
              textValue={item.nativeLabel}
              className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-ink transition-colors outline-none data-[focused]:bg-brand-tint data-[focused]:text-brand data-[selected]:bg-brand-tint data-[selected]:font-semibold data-[selected]:text-brand"
            >
              {item.nativeLabel}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </Select>
  );
}
