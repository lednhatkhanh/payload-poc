import { cn, LocaleProvider } from '@repo/ui';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { notFound } from 'next/navigation';
import type React from 'react';
import { isRTL } from 'react-aria-components/I18nProvider';
import { isSupportedLocale } from '../../lib/locales.ts';
import '../globals.css';

const plusJakarta = localFont({
  src: [
    { path: '../fonts/plus-jakarta-sans-latin.woff2', style: 'normal' },
    { path: '../fonts/plus-jakarta-sans-vi.woff2', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-plus-jakarta',
  weight: '200 800',
});

const inter = localFont({
  src: [
    { path: '../fonts/inter-latin.woff2', style: 'normal' },
    { path: '../fonts/inter-vi.woff2', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-inter',
  weight: '100 900',
});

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
    <html lang={locale} dir={dir} className={cn(plusJakarta.variable, inter.variable)}>
      <body className="bg-surface-muted font-sans text-ink antialiased">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
