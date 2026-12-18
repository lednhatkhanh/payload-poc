'use client';

import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import { Button, type ButtonProps } from 'react-aria-components/Button';
import { cn } from './cn.ts';

export type BrandButtonProps = ButtonProps & {
  variant?: 'primary' | 'secondary';
};

/**
 * Accessible React Aria `Button` styled with ONE Line semantic `@theme` tokens.
 */
export function BrandButton({
  className,
  variant = 'primary',
  ...props
}: BrandButtonProps): React.JSX.Element {
  return (
    <Button
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(
          'inline-flex cursor-pointer items-center justify-center rounded-md px-4 py-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pressed:scale-95',
          variant === 'primary'
            ? 'bg-brand text-brand-foreground hover:bg-brand-hover'
            : 'border border-border-strong bg-surface text-ink hover:bg-surface-muted',
          resolvedClassName,
        ),
      )}
      {...props}
    />
  );
}
