'use client';

import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import { Button } from 'react-aria-components/Button';
import {
  Disclosure,
  DisclosurePanel,
  type DisclosureProps,
} from 'react-aria-components/Disclosure';
import { DisclosureGroup, type DisclosureGroupProps } from 'react-aria-components/DisclosureGroup';
import { Heading } from 'react-aria-components/Heading';
import { cn } from './cn.ts';
import { IconChevronDown } from './Icons.tsx';

export type AccordionGroupProps = DisclosureGroupProps;

/**
 * Accessible React Aria `DisclosureGroup` container rendering stacked bordered accordion cards.
 */
export function AccordionGroup({
  allowsMultipleExpanded = true,
  className,
  ...props
}: AccordionGroupProps): React.JSX.Element {
  return (
    <DisclosureGroup
      allowsMultipleExpanded={allowsMultipleExpanded}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn('flex flex-col gap-3', resolvedClassName),
      )}
      {...props}
    />
  );
}

export type AccordionItemProps = Omit<DisclosureProps, 'children'> & {
  badge?: string;
  children: React.ReactNode;
  subtitle?: string;
  title: string;
};

/**
 * Accessible React Aria `Disclosure` card with expandable body and animated chevron indicator.
 */
export function AccordionItem({
  badge,
  children,
  className,
  subtitle,
  title,
  ...props
}: AccordionItemProps): React.JSX.Element {
  return (
    <Disclosure
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(
          'group overflow-hidden rounded-xl border border-border bg-surface card-elevated transition-colors data-[expanded]:border-brand-tint-border',
          resolvedClassName,
        ),
      )}
      {...props}
    >
      <Heading level={3} className="m-0">
        <Button
          slot="trigger"
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-ink">{title}</span>
              {badge ? (
                <span className="rounded-md border border-brand-tint-border bg-brand-tint px-2 py-0.5 text-xs font-semibold text-brand">
                  {badge}
                </span>
              ) : null}
            </span>
            {subtitle ? <span className="text-xs text-ink-muted">{subtitle}</span> : null}
          </span>
          <IconChevronDown className="h-5 w-5 shrink-0 text-ink-subtle transition-transform duration-200 group-data-[expanded]:rotate-180 group-data-[expanded]:text-brand" />
        </Button>
      </Heading>
      <DisclosurePanel className="border-t border-border bg-surface px-5 py-5 text-sm leading-relaxed text-ink-muted">
        {children}
      </DisclosurePanel>
    </Disclosure>
  );
}
