'use client';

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
};

/**
 * Accessible React Aria `Select` for switching between English (`en`), Vietnamese (`vi`),
 * and Japanese (`ja`) while preserving the active country portal route.
 */
export function LocaleSwitcher({
  currentPath,
  locale,
  onNavigate,
}: LocaleSwitcherProps): React.JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const activeLocale = isSupportedLocale(locale) ? locale : 'en';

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
      <Label className="text-xs font-medium text-ink-muted">Language</Label>
      <Button className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink transition-colors outline-none hover:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
        <SelectValue />
        <span aria-hidden="true" className="text-ink-subtle">
          ▾
        </span>
      </Button>
      <Popover className="z-50 min-w-36 rounded-md border border-border-strong bg-surface p-1 shadow-md">
        <ListBox items={LOCALE_OPTIONS} className="outline-none">
          {(item) => (
            <ListBoxItem
              id={item.code}
              textValue={item.nativeLabel}
              className="cursor-pointer rounded-sm px-2.5 py-1.5 text-xs font-medium text-ink outline-none data-[focused]:bg-brand-tint data-[focused]:text-brand data-[selected]:bg-brand-tint data-[selected]:font-semibold data-[selected]:text-brand"
            >
              {item.nativeLabel}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </Select>
  );
}
