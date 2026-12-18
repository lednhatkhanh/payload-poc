'use client';

import type React from 'react';
import { I18nProvider, type I18nProviderProps } from 'react-aria-components/I18nProvider';

export type LocaleProviderProps = I18nProviderProps;

/**
 * Client wrapper around React Aria's `I18nProvider` so App Router layouts can bind
 * formatting, collation, and directionality to the URL `[locale]`.
 */
export function LocaleProvider({ children, locale }: LocaleProviderProps): React.JSX.Element {
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}
