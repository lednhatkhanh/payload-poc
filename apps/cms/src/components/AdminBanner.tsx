import type React from 'react';

/**
 * Custom Payload Admin dashboard banner demonstrating Tailwind CSS v4 utility
 * classes layered cleanly alongside `@payloadcms/ui` without Preflight leakage.
 */
export function AdminBanner(): React.JSX.Element {
  return (
    <div className="tw-scope mb-6 rounded-md border border-border bg-surface p-4 text-ink">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            ONE Line Shipping Portal POC
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Payload CMS 3.x multi-site management hub backed by PostgreSQL &amp; Drizzle.
          </p>
        </div>
        <span className="rounded bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground">
          CMS Active
        </span>
      </div>
    </div>
  );
}
