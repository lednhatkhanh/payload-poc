import { LocaleProvider } from '@repo/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type React from 'react';
import { isRTL } from 'react-aria-components/I18nProvider';
import { isSupportedLocale } from '../../lib/locales.ts';
import '../globals.css';

export const metadata: Metadata = {
  title: 'ONE Global Shipping Portal | Payload CMS POC',
  description: 'Multi-tenant container shipping portal powered by Payload CMS and Next.js 16.',
};

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{
    locale: string;
  }>;
};

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const dir = isRTL(locale) ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir}>
      <body className="bg-surface text-ink antialiased">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
