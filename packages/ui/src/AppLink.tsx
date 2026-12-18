'use client';

import NextLink from 'next/link';
import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import { Link, type LinkProps } from 'react-aria-components/Link';
import { cn } from './cn.ts';

export type AppLinkProps = LinkProps & {
  href: string;
  variant?: 'inline' | 'nav' | 'action';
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
          'transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          variant === 'inline' && 'text-brand underline-offset-4 hover:underline',
          variant === 'nav' && 'text-sm font-medium text-ink-muted hover:text-brand',
          variant === 'action' &&
            'rounded-md px-3 py-1.5 text-xs font-semibold text-ink hover:bg-brand-tint hover:text-brand',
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
