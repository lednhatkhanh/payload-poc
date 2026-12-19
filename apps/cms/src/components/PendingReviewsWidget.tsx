import Link from 'next/link';
import type { ServerComponentProps } from 'payload';
import type React from 'react';
import { hasGlobalTenantAccess } from '../access/roles.ts';

type PendingReviewItem = {
  collection: 'pages' | 'news';
  id: number | string;
  tenantName: string;
  title: string;
  updatedAt: string;
};

function extractTenantLabel(tenant: unknown): string {
  if (tenant && typeof tenant === 'object') {
    const record = tenant as { name?: unknown; slug?: unknown };
    if (typeof record.name === 'string' && record.name.length > 0) {
      return record.name;
    }
    if (typeof record.slug === 'string' && record.slug.length > 0) {
      return record.slug;
    }
  }
  return 'Scoped tenant';
}

function formatUpdatedAt(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Payload Admin dashboard widget listing `pages` and `news` items currently
 * awaiting editorial review (`reviewStatus: 'in_review'`) within the active user's scope.
 */
export async function PendingReviewsWidget({
  payload,
  user,
}: ServerComponentProps): Promise<React.JSX.Element> {
  if (!user) {
    return <></>;
  }

  const [pagesResult, newsResult] = await Promise.all([
    payload.find({
      collection: 'pages',
      depth: 1,
      draft: true,
      limit: 5,
      overrideAccess: false,
      sort: '-updatedAt',
      user,
      where: {
        reviewStatus: {
          equals: 'in_review',
        },
      },
    }),
    payload.find({
      collection: 'news',
      depth: 1,
      draft: true,
      limit: 5,
      overrideAccess: false,
      sort: '-updatedAt',
      user,
      where: {
        reviewStatus: {
          equals: 'in_review',
        },
      },
    }),
  ]);

  const totalPending = pagesResult.totalDocs + newsResult.totalDocs;
  const items: PendingReviewItem[] = [
    ...pagesResult.docs.map((doc) => ({
      collection: 'pages' as const,
      id: doc.id,
      tenantName: extractTenantLabel((doc as { tenant?: unknown }).tenant),
      title: doc.title,
      updatedAt: doc.updatedAt,
    })),
    ...newsResult.docs.map((doc) => ({
      collection: 'news' as const,
      id: doc.id,
      tenantName: extractTenantLabel((doc as { tenant?: unknown }).tenant),
      title: doc.title,
      updatedAt: doc.updatedAt,
    })),
  ]
    .toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 6);

  const scopeLabel = hasGlobalTenantAccess(user)
    ? 'All tenants (Global scope)'
    : 'Assigned tenant scope';

  return (
    <section
      aria-label="Pending editorial reviews"
      className="tw-scope mb-6 rounded-md border border-border bg-surface p-4 text-ink"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-warning uppercase">
            Editorial Review Queue
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">{scopeLabel}</p>
        </div>
        <span className="rounded bg-warning-tint px-2.5 py-1 text-xs font-medium text-warning">
          {totalPending} awaiting review
        </span>
      </div>

      {items.length === 0 ? (
        <p className="mt-3 rounded border border-border bg-surface-muted px-3 py-2 text-sm text-ink-muted">
          No pages or news items are currently waiting in review.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded border border-border">
          {items.map((item) => (
            <li
              key={`${item.collection}-${item.id}`}
              className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-muted uppercase">
                    {item.collection}
                  </span>
                  <Link
                    className="truncate text-sm font-medium text-ink hover:text-brand hover:underline"
                    href={`/admin/collections/${item.collection}/${item.id}`}
                  >
                    {item.title}
                  </Link>
                </div>
                <p className="mt-0.5 text-xs text-ink-subtle">
                  {item.tenantName}
                  {item.updatedAt ? ` · Updated ${formatUpdatedAt(item.updatedAt)}` : ''}
                </p>
              </div>
              <Link
                className="rounded bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground hover:bg-brand-hover"
                href={`/admin/collections/${item.collection}/${item.id}`}
              >
                Review
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
