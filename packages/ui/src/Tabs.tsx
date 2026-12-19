'use client';

import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import {
  Tab,
  TabList,
  type TabListProps,
  TabPanel,
  type TabPanelProps,
  TabPanels,
  type TabPanelsProps,
  type TabProps,
  Tabs,
  type TabsProps,
} from 'react-aria-components/Tabs';
import { cn } from './cn.ts';

export type PortalTabsVariant = 'pill' | 'segmented';

export type PortalTabsProps = TabsProps;

export function PortalTabs({ className, ...props }: PortalTabsProps): React.JSX.Element {
  return (
    <Tabs
      className={composeRenderProps(className, (resolvedClassName) =>
        cn('flex w-full flex-col gap-6', resolvedClassName),
      )}
      {...props}
    />
  );
}

export type PortalTabListProps<T extends object> = TabListProps<T> & {
  variant?: PortalTabsVariant;
};

const TAB_LIST_VARIANT_CLASSES: Record<PortalTabsVariant, string> = {
  pill: 'flex w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-border bg-surface p-1.5 card-elevated-hover',
  segmented:
    'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border bg-surface-muted p-1',
};

export function PortalTabList<T extends object>({
  className,
  variant = 'pill',
  ...props
}: PortalTabListProps<T>): React.JSX.Element {
  return (
    <TabList
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(TAB_LIST_VARIANT_CLASSES[variant], resolvedClassName),
      )}
      {...props}
    />
  );
}

export type PortalTabProps = TabProps & {
  variant?: PortalTabsVariant;
};

const TAB_VARIANT_CLASSES: Record<PortalTabsVariant, string> = {
  pill: 'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-muted transition-all outline-none hover:bg-surface-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-brand data-[selected]:bg-brand data-[selected]:text-brand-foreground data-[selected]:shadow-xs',
  segmented:
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-ink-muted transition-all outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-brand data-[selected]:bg-navy data-[selected]:text-on-dark data-[selected]:shadow-xs',
};

export function PortalTab({
  className,
  variant = 'pill',
  ...props
}: PortalTabProps): React.JSX.Element {
  return (
    <Tab
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(TAB_VARIANT_CLASSES[variant], resolvedClassName),
      )}
      {...props}
    />
  );
}

export type PortalTabPanelsProps<T extends object> = TabPanelsProps<T>;

export function PortalTabPanels<T extends object>({
  className,
  ...props
}: PortalTabPanelsProps<T>): React.JSX.Element {
  return <TabPanels className={cn('w-full', className)} {...props} />;
}

export type PortalTabPanelProps = TabPanelProps;

export function PortalTabPanel({ className, ...props }: PortalTabPanelProps): React.JSX.Element {
  return (
    <TabPanel
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(
          'flex flex-col gap-10 outline-none focus-visible:ring-2 focus-visible:ring-brand',
          resolvedClassName,
        ),
      )}
      {...props}
    />
  );
}
