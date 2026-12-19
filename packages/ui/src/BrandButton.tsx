'use client';

import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import { Button, type ButtonProps } from 'react-aria-components/Button';
import { cn } from './cn.ts';

export type BrandButtonVariant = 'primary' | 'secondary' | 'ghost' | 'hero' | 'hero-outline';
export type BrandButtonSize = 'sm' | 'md' | 'lg';

export type BrandButtonProps = ButtonProps & {
  size?: BrandButtonSize;
  variant?: BrandButtonVariant;
};

const SIZE_CLASSES: Record<BrandButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-sm',
};

const VARIANT_CLASSES: Record<BrandButtonVariant, string> = {
  primary: 'bg-brand text-brand-foreground shadow-sm hover:bg-brand-hover hover:shadow-md',
  secondary:
    'border border-border-strong bg-surface text-ink shadow-xs hover:border-ink-subtle hover:bg-surface-muted',
  ghost: 'bg-transparent text-ink-muted hover:bg-surface-subtle hover:text-ink',
  hero: 'bg-brand text-brand-foreground shadow-md hover:bg-brand-hover hover:shadow-lg',
  'hero-outline':
    'border border-border-on-dark bg-glass-dark text-on-dark backdrop-blur-sm hover:bg-navy-elevated',
};

/**
 * Accessible React Aria `Button` styled with Maritime Editorial Portal `@theme` tokens.
 */
export function BrandButton({
  className,
  size = 'md',
  variant = 'primary',
  ...props
}: BrandButtonProps): React.JSX.Element {
  return (
    <Button
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(
          'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold tracking-tight transition-all outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pressed:scale-95',
          SIZE_CLASSES[size],
          VARIANT_CLASSES[variant],
          resolvedClassName,
        ),
      )}
      {...props}
    />
  );
}
