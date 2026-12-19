'use client';

import NextLink from 'next/link';
import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import { Link, type LinkProps } from 'react-aria-components/Link';
import { cn } from './cn.ts';

export type AppLinkVariant =
  | 'inline'
  | 'inline-dark'
  | 'nav'
  | 'nav-dark'
  | 'action'
  | 'action-dark'
  | 'cta'
  | 'cta-sm'
  | 'cta-outline'
  | 'pill'
  | 'card'
  | 'footer';

export type AppLinkProps = LinkProps & {
  href: string;
  variant?: AppLinkVariant;
};

const VARIANT_CLASSES: Record<AppLinkVariant, string> = {
  inline:
    'inline-flex items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:text-brand-hover hover:underline',
  'inline-dark':
    'inline-flex items-center gap-1.5 font-semibold text-on-dark underline-offset-4 hover:text-brand-tint-border hover:underline',
  nav: 'inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-brand',
  'nav-dark':
    'inline-flex items-center gap-1.5 text-sm font-medium text-on-dark-muted hover:text-on-dark',
  action:
    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-ink hover:bg-brand-tint hover:text-brand',
  'action-dark':
    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-on-dark-muted hover:bg-navy-elevated hover:text-on-dark',
  cta: 'inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-foreground shadow-sm hover:bg-brand-hover hover:shadow-md',
  'cta-sm':
    'inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-foreground shadow-sm hover:bg-brand-hover hover:shadow-md',
  'cta-outline':
    'inline-flex items-center justify-center gap-2 rounded-lg border border-border-on-dark bg-glass-dark px-5 py-2.5 text-sm font-semibold text-on-dark backdrop-blur-sm hover:bg-navy-elevated',
  pill: 'inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs hover:border-brand hover:bg-brand-tint hover:text-brand',
  card: 'block rounded-xl text-ink hover:text-brand',
  footer: 'inline-flex items-center gap-1.5 text-sm text-on-dark-muted hover:text-on-dark',
};

/**
 * Accessible React Aria `Link` delegating client navigation to Next.js `Link` via `render`.
 */
export function AppLink({
  className,
  href,
  variant = 'inline',
  ...props
}: AppLinkProps): React.JSX.Element {
  return (
    <Link
      href={href}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(
          'transition-all outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          VARIANT_CLASSES[variant],
          resolvedClassName,
        ),
      )}
      render={(linkProps) =>
        'href' in linkProps && linkProps.href ? (
          <NextLink {...linkProps} href={linkProps.href} />
        ) : (
          <NextLink href={href} className={linkProps.className}>
            {linkProps.children}
          </NextLink>
        )
      }
      {...props}
    />
  );
}
