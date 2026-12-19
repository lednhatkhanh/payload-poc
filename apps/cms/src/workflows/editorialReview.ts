import {
  type Access,
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type Field,
  type TaskConfig,
  type Where,
} from 'payload';
import {
  canReviewTenant,
  getUserReviewableTenantIds,
  hasGlobalTenantAccess,
  isCountryEditorOnly,
} from '../access/roles.ts';
import { extractRelationId } from '../lib/relations.ts';

export const REVIEW_STATUS_OPTIONS = [
  { label: 'Draft', value: 'draft' },
  { label: 'In Review', value: 'in_review' },
  { label: 'Changes Requested', value: 'changes_requested' },
  { label: 'Approved', value: 'approved' },
] as const;

export type ReviewStatus = (typeof REVIEW_STATUS_OPTIONS)[number]['value'];

export type EditorialNotificationPayload = {
  actorId?: string;
  collection: string;
  docId: string;
  docTitle?: string;
  fromStatus?: string;
  reviewNotes?: string;
  tenantId?: string;
  toStatus: string;
};

export type EditorialNotificationHandler = (
  notification: EditorialNotificationPayload,
) => Promise<void> | void;

let customNotificationHandler: EditorialNotificationHandler | null = null;

/**
 * Overrides the transport used by `notifyEditorialReview` jobs (e.g., stubbing email/webhook
 * delivery in integration tests). Pass `null` to restore default structured logging.
 */
export function setEditorialNotificationHandler(
  handler: EditorialNotificationHandler | null,
): void {
  customNotificationHandler = handler;
}

/**
 * Reusable editorial review metadata fields shared by `pages` and `news`.
 * Wrapped in a collapsible panel so all fields stay at the top level of each document.
 */
export const editorialReviewFields: Field[] = [
  {
    type: 'collapsible',
    label: 'Editorial Review',
    admin: {
      position: 'sidebar',
      initCollapsed: false,
    },
    fields: [
      {
        name: 'reviewStatus',
        type: 'select',
        required: true,
        defaultValue: 'draft',
        index: true,
        options: [...REVIEW_STATUS_OPTIONS],
      },
      {
        name: 'reviewNotes',
        type: 'textarea',
      },
      {
        name: 'reviewedBy',
        type: 'relationship',
        relationTo: 'users',
        admin: {
          readOnly: true,
        },
      },
      {
        name: 'reviewedAt',
        type: 'date',
        admin: {
          readOnly: true,
        },
      },
    ],
  },
];

function isPublishOrReviewAction(data: Record<string, unknown> | undefined): boolean {
  if (!data) {
    return false;
  }
  return (
    data._status === 'published' ||
    data.published === true ||
    data.reviewStatus === 'approved' ||
    data.reviewStatus === 'changes_requested'
  );
}

/**
 * Public reads only return documents that are both `_status: 'published'` and `published: true`.
 */
export const editorialReadAccess: Access = ({ req }) => {
  if (req.user) {
    return true;
  }
  const where: Where = {
    and: [{ _status: { equals: 'published' } }, { published: { equals: true } }],
  };
  return where;
};

/**
 * Blocks Country Editors from creating already-published or reviewer-approved documents.
 */
export const editorialCreateAccess: Access = ({ req, data }) => {
  if (!req.user) {
    return false;
  }
  if (isPublishOrReviewAction(data as Record<string, unknown> | undefined)) {
    const tenantId = extractRelationId((data as { tenant?: unknown } | undefined)?.tenant);
    return canReviewTenant(req.user, tenantId);
  }
  return true;
};

/**
 * Restricts publishing, approving, requesting changes, and scheduled publishing
 * (`schedulePublishHandler` evaluates `docAccessOperation` with `{ _status: 'published' }`)
 * to Global Reviewers/Admins and tenant Country Admins/Reviewers.
 */
export const editorialUpdateAccess: Access = ({ req, data }) => {
  if (!req.user) {
    return false;
  }
  if (!isPublishOrReviewAction(data as Record<string, unknown> | undefined)) {
    return true;
  }
  if (hasGlobalTenantAccess(req.user)) {
    return true;
  }
  const reviewableTenantIds = getUserReviewableTenantIds(req.user);
  if (reviewableTenantIds.length === 0) {
    return false;
  }
  return {
    tenant: {
      in: reviewableTenantIds,
    },
  };
};

/**
 * Restricts direct user job queueing (e.g. `schedulePublish`) to Global Reviewers/Admins
 * and users who hold `country-admin` or `reviewer` on at least one tenant.
 */
export function canQueueEditorialJobs(user: Parameters<typeof hasGlobalTenantAccess>[0]): boolean {
  if (!user) {
    return false;
  }
  return hasGlobalTenantAccess(user) || getUserReviewableTenantIds(user).length > 0;
}

function assertEditorTransitionAllowed(
  previousStatus: ReviewStatus,
  nextStatus: ReviewStatus,
  operation: 'create' | 'update',
  requestedDocStatus: unknown,
  requestedPublishedFlag: unknown,
): void {
  if (requestedDocStatus === 'published' || requestedPublishedFlag === true) {
    throw new APIError(
      'Country editors cannot publish content or schedule publication directly. Submit for review instead.',
      403,
      undefined,
      true,
    );
  }

  if (nextStatus === 'approved' || nextStatus === 'changes_requested') {
    throw new APIError(
      `Country editors cannot set reviewStatus to "${nextStatus}".`,
      403,
      undefined,
      true,
    );
  }

  if (operation === 'update' && nextStatus !== previousStatus) {
    const canSubmitForReview =
      (previousStatus === 'draft' || previousStatus === 'changes_requested') &&
      nextStatus === 'in_review';
    if (!canSubmitForReview) {
      throw new APIError(
        `Country editors cannot transition reviewStatus from "${previousStatus}" to "${nextStatus}".`,
        403,
        undefined,
        true,
      );
    }
  }
}

/**
 * Creates a `beforeChange` hook enforcing role-based editorial review transitions,
 * stamping `reviewedBy`/`reviewedAt` on reviewer decisions, and syncing the legacy
 * `published` boolean from `_status === 'published'`.
 */
export function createEditorialBeforeChangeHook(
  collectionSlug: 'pages' | 'news',
): CollectionBeforeChangeHook {
  return ({ data, originalDoc, operation, req }) => {
    const original = originalDoc as
      | {
          _status?: string;
          published?: boolean;
          reviewStatus?: ReviewStatus;
          reviewedAt?: string | null;
          reviewedBy?: unknown;
          tenant?: unknown;
        }
      | undefined;

    const tenantId = extractRelationId(data.tenant ?? original?.tenant);
    const previousStatus: ReviewStatus = original?.reviewStatus ?? 'draft';
    const nextStatus: ReviewStatus =
      (data.reviewStatus as ReviewStatus | undefined) ?? previousStatus;

    if (req.user) {
      const canReview = canReviewTenant(req.user, tenantId);
      if (!canReview || isCountryEditorOnly(req.user, tenantId)) {
        assertEditorTransitionAllowed(
          previousStatus,
          nextStatus,
          operation,
          data._status,
          data.published,
        );

        // Prevent editors from spoofing review audit metadata.
        if (operation === 'create') {
          data.reviewedBy = null;
          data.reviewedAt = null;
        } else {
          data.reviewedBy = extractRelationId(original?.reviewedBy);
          data.reviewedAt = original?.reviewedAt ?? null;
        }
      } else if (
        nextStatus !== previousStatus &&
        (nextStatus === 'changes_requested' || nextStatus === 'approved')
      ) {
        data.reviewedBy = req.user.id;
        data.reviewedAt = new Date().toISOString();
      }
    } else if (data._status === undefined && data.published === true) {
      // Allow trusted system scripts (no `req.user`) passing `published: true` without `_status`.
      data._status = 'published';
    }

    // Keep `published` boolean in sync with Payload's draft/publish `_status`.
    const effectiveDocStatus = (data._status ?? original?._status ?? 'draft') as string;
    data.published = effectiveDocStatus === 'published';

    if (!data.reviewStatus) {
      data.reviewStatus = previousStatus;
    }

    if (collectionSlug === 'news' && data.published && !data.publishedAt) {
      data.publishedAt = new Date().toISOString();
    }

    return data;
  };
}

/**
 * Creates an `afterChange` hook that asynchronously enqueues `notifyEditorialReview`
 * in Payload Jobs Queue whenever `reviewStatus` transitions.
 */
export function createEditorialAfterChangeHook(
  collectionSlug: 'pages' | 'news',
): CollectionAfterChangeHook {
  return async ({ doc, previousDoc, req }) => {
    const previous = previousDoc as { reviewStatus?: string } | undefined;
    const current = doc as {
      id: number | string;
      reviewNotes?: string | null;
      reviewStatus?: string;
      tenant?: unknown;
      title?: string | null;
    };

    const fromStatus = previous?.reviewStatus ?? 'draft';
    const toStatus = current.reviewStatus ?? 'draft';

    if (fromStatus === toStatus) {
      return doc;
    }

    const tenantId = extractRelationId(current.tenant);

    await req.payload.jobs.queue({
      task: 'notifyEditorialReview',
      req,
      overrideAccess: true,
      input: {
        collection: collectionSlug,
        docId: String(current.id),
        docTitle: typeof current.title === 'string' ? current.title : undefined,
        tenantId: tenantId !== null ? String(tenantId) : undefined,
        fromStatus,
        toStatus,
        actorId: req.user?.id !== undefined ? String(req.user.id) : undefined,
        reviewNotes: typeof current.reviewNotes === 'string' ? current.reviewNotes : undefined,
      },
    });

    return doc;
  };
}

/**
 * Payload Jobs Queue task handler that dispatches editorial review transition notifications
 * via the injected transport handler or structured logger fallback.
 */
export const notifyEditorialReviewTask: TaskConfig = {
  slug: 'notifyEditorialReview',
  retries: 2,
  inputSchema: [
    { name: 'collection', type: 'text', required: true },
    { name: 'docId', type: 'text', required: true },
    { name: 'docTitle', type: 'text' },
    { name: 'tenantId', type: 'text' },
    { name: 'fromStatus', type: 'text' },
    { name: 'toStatus', type: 'text', required: true },
    { name: 'actorId', type: 'text' },
    { name: 'reviewNotes', type: 'text' },
  ],
  outputSchema: [{ name: 'delivered', type: 'checkbox', required: true }],
  handler: async ({ input, req }) => {
    const raw = input as Record<string, unknown>;
    const notification: EditorialNotificationPayload = {
      collection: typeof raw.collection === 'string' ? raw.collection : '',
      docId: typeof raw.docId === 'string' ? raw.docId : '',
      toStatus: typeof raw.toStatus === 'string' ? raw.toStatus : '',
      ...(typeof raw.docTitle === 'string' ? { docTitle: raw.docTitle } : {}),
      ...(typeof raw.tenantId === 'string' ? { tenantId: raw.tenantId } : {}),
      ...(typeof raw.fromStatus === 'string' ? { fromStatus: raw.fromStatus } : {}),
      ...(typeof raw.actorId === 'string' ? { actorId: raw.actorId } : {}),
      ...(typeof raw.reviewNotes === 'string' ? { reviewNotes: raw.reviewNotes } : {}),
    };

    if (customNotificationHandler) {
      await customNotificationHandler(notification);
    } else {
      req.payload.logger.info({
        msg: 'Editorial review notification dispatched',
        ...notification,
      });
    }

    return {
      output: {
        delivered: true,
      },
    };
  },
};
