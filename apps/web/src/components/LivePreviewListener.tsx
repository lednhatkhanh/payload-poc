'use client';

import { RefreshRouteOnSave } from '@payloadcms/live-preview-react';
import { IconInfo } from '@repo/ui';
import { usePathname, useRouter } from 'next/navigation';
import type React from 'react';
import { useCallback } from 'react';

export type LivePreviewListenerProps = {
  serverURL: string;
};

/**
 * Mounts Payload's `RefreshRouteOnSave` postMessage listener and a subtle Draft Mode bar
 * allowing editors to exit preview mode safely.
 */
export function LivePreviewListener({ serverURL }: LivePreviewListenerProps): React.JSX.Element {
  const router = useRouter();
  const pathname = usePathname();

  const handleRefresh = useCallback(() => {
    router.refresh();
  }, [router]);

  const disableHref = `/api/draft/disable?redirect=${encodeURIComponent(pathname || '/en')}`;

  return (
    <>
      <RefreshRouteOnSave refresh={handleRefresh} serverURL={serverURL} />
      <output className="block border-b border-brand-tint-border bg-brand-tint px-6 py-2.5 text-xs text-ink">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 font-semibold text-brand">
            <IconInfo className="h-4 w-4" />
            Draft Mode active — Live Preview synced with CMS
          </span>
          <a
            href={disableHref}
            className="rounded-lg border border-brand-tint-border bg-surface px-3 py-1 font-semibold text-brand shadow-xs transition-colors hover:bg-surface-muted"
          >
            Exit Preview
          </a>
        </div>
      </output>
    </>
  );
}
