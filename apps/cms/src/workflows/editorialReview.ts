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
  assertOnlyAllowedFieldsChanged,
  assertOnlyLocalizedFieldsChanged,
  canUpdateReviewNotesField,
  consumeRawUpdateData,
  hasAnyLocalizedFieldChanged,
} from '../access/guards.ts';
import {
  buildTenantScopedAccess,
  canEditTenant,
  canReviewTenant,
  canTranslateLocale,
  canTranslateTenant,
  getEditableTenantIds,
  getReviewableTenantIds,
  isGlobalAdmin,
  isGlobalEditor,
  isGlobalReviewer,
  isTranslatorOnly,
  isUserWithRoles,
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
        access: {
          create: canUpdateReviewNotesField,
          update: canUpdateReviewNotesField,
        },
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

function isPublishUpdateAction(data: Record<string, unknown> | undefined): boolean {
  if (!data) {
    return false;
  }
  return data._status === 'published' || (data.published === true && data._status !== 'draft');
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
 * Allows only Admins and Editors to create `pages` or `news`.
 * Blocks publishing/approving at creation time unless the user also holds review permissions.
 */
export const editorialCreateAccess: Access = ({ req, data }) => {
  if (!isUserWithRoles(req.user)) {
    return false;
  }
  if (isGlobalAdmin(req.user)) {
    return true;
  }

  const record = data as Record<string, unknown> | undefined;
  const tenantId = extractRelationId(record?.tenant);
  const needsReview = isPublishOrReviewAction(record);

  if (tenantId !== null) {
    if (!canEditTenant(req.user, tenantId)) {
      return false;
    }
    return needsReview ? canReviewTenant(req.user, tenantId) : true;
  }

  const canCreateAny = isGlobalEditor(req.user) || getEditableTenantIds(req.user).length > 0;
  if (!canCreateAny) {
    return false;
  }
  if (needsReview) {
    return isGlobalReviewer(req.user) || getReviewableTenantIds(req.user).length > 0;
  }
  return true;
};

/**
 * Restricts publishing, approving, requesting changes, and scheduled publishing
 * (`schedulePublishHandler` evaluates `docAccessOperation` with `{ _status: 'published' }`)
 * to Global Admins/Reviewers and tenant Country Reviewers.
 * Non-publish updates are allowed for Editors, Reviewers, and Translators in scope;
 * translator-only writes fail fast on disallowed locales.
 */
export const editorialUpdateAccess: Access = ({ req, data }) => {
  if (!isUserWithRoles(req.user)) {
    return false;
  }
  if (isGlobalAdmin(req.user)) {
    return true;
  }

  const record = data as Record<string, unknown> | undefined;
  if (isPublishUpdateAction(record)) {
    if (isGlobalReviewer(req.user)) {
      return true;
    }
    const reviewableTenantIds = getReviewableTenantIds(req.user);
    if (reviewableTenantIds.length === 0) {
      return false;
    }
    return {
      tenant: {
        in: reviewableTenantIds,
      },
    };
  }

  if (
    isTranslatorOnly(req.user) &&
    record !== undefined &&
    !canTranslateLocale(req.user, req.locale)
  ) {
    return false;
  }

  return buildTenantScopedAccess(req.user, {
    allowGlobalRoles: ['global-editor', 'global-reviewer', 'global-translator'],
    allowTenantRoles: ['editor', 'reviewer', 'translator'],
  });
};

/**
 * Allows Admins and Reviewers to delete any document in scope; Editors may delete only
 * unpublished drafts in scope; Translators cannot delete documents.
 */
export const editorialDeleteAccess: Access = ({ req }) => {
  if (!isUserWithRoles(req.user)) {
    return false;
  }
  if (isGlobalAdmin(req.user) || isGlobalReviewer(req.user)) {
    return true;
  }

  const clauses: Where[] = [];
  const reviewableTenantIds = getReviewableTenantIds(req.user);
  if (reviewableTenantIds.length > 0) {
    clauses.push({
      tenant: {
        in: reviewableTenantIds,
      },
    });
  }

  if (isGlobalEditor(req.user)) {
    clauses.push({
      and: [{ _status: { not_equals: 'published' } }, { published: { equals: false } }],
    });
  } else {
    const editableTenantIds = getEditableTenantIds(req.user);
    if (editableTenantIds.length > 0) {
      clauses.push({
        and: [
          { tenant: { in: editableTenantIds } },
          { _status: { not_equals: 'published' } },
          { published: { equals: false } },
        ],
      });
    }
  }

  if (clauses.length === 0) {
    return false;
  }
  if (clauses.length === 1) {
    return clauses[0]!;
  }
  return {
    or: clauses,
  };
};

/**
 * Restricts direct user job queueing (e.g. `schedulePublish`) to Global Admins/Reviewers
 * and users who hold `reviewer` on at least one tenant.
 */
export function canQueueEditorialJobs(user: Parameters<typeof isUserWithRoles>[0]): boolean {
  if (!isUserWithRoles(user)) {
    return false;
  }
  return isGlobalAdmin(user) || isGlobalReviewer(user) || getReviewableTenantIds(user).length > 0;
}

function assertNonReviewerTransitionAllowed(
  previousStatus: ReviewStatus,
  nextStatus: ReviewStatus,
  operation: 'create' | 'update',
  requestedDocStatus: unknown,
  requestedPublishedFlag: unknown,
  originalDocStatus: string | undefined,
): void {
  const tryingToPublish =
    requestedDocStatus === 'published' ||
    (requestedPublishedFlag === true && (operation === 'create' || requestedDocStatus !== 'draft'));

  if (tryingToPublish) {
    throw new APIError(
      'Forbidden: only Reviewers and Admins can publish content or schedule publication.',
      403,
      undefined,
      true,
    );
  }

  if (
    operation === 'update' &&
    originalDocStatus === 'published' &&
    requestedDocStatus !== 'draft'
  ) {
    throw new APIError(
      'Editors and translators cannot modify a live published version directly. Save changes as a draft for review.',
      403,
      undefined,
      true,
    );
  }

  if (
    (operation === 'create' || nextStatus !== previousStatus) &&
    (nextStatus === 'approved' || nextStatus === 'changes_requested')
  ) {
    throw new APIError(
      `Forbidden: only Reviewers and Admins can set reviewStatus to "${nextStatus}".`,
      403,
      undefined,
      true,
    );
  }

  if (operation === 'update' && nextStatus !== previousStatus) {
    const canSubmitForReview =
      (previousStatus === 'draft' ||
        previousStatus === 'changes_requested' ||
        previousStatus === 'approved') &&
      nextStatus === 'in_review';
    const canResetToDraft =
      (previousStatus === 'approved' || previousStatus === 'in_review') && nextStatus === 'draft';
    if (!canSubmitForReview && !canResetToDraft) {
      throw new APIError(
        `Cannot transition reviewStatus from "${previousStatus}" to "${nextStatus}" without reviewer permissions.`,
        403,
        undefined,
        true,
      );
    }
  }
}

/**
 * Creates a `beforeChange` hook enforcing role-based editorial review transitions,
 * strict four-eyes reviewer restrictions, translator `allowedLocales` + localized-only
 * field diffs, `reviewedBy`/`reviewedAt` stamping, and `published` boolean syncing.
 */
export function createEditorialBeforeChangeHook(
  collectionSlug: 'pages' | 'news',
): CollectionBeforeChangeHook {
  const reviewerAllowedFields = new Set<string>([
    'reviewStatus',
    'reviewNotes',
    '_status',
    'published',
    'reviewedBy',
    'reviewedAt',
    ...(collectionSlug === 'news' ? ['publishedAt'] : []),
  ]);

  const translatorAllowedFields = new Set<string>([
    'reviewStatus',
    '_status',
    'published',
    'reviewedBy',
    'reviewedAt',
  ]);

  return ({ data, originalDoc, operation, req }) => {
    const original = originalDoc as
      | ({
          _status?: string;
          published?: boolean;
          reviewStatus?: ReviewStatus;
          reviewedAt?: string | null;
          reviewedBy?: unknown;
          tenant?: unknown;
        } & Record<string, unknown>)
      | undefined;

    const rawUpdateData = consumeRawUpdateData(
      req,
      collectionSlug,
      original?.id as number | string | undefined,
    );
    const effectiveData = rawUpdateData ? { ...data, ...rawUpdateData } : data;
    const tenantId = extractRelationId(effectiveData.tenant ?? original?.tenant);
    const previousStatus: ReviewStatus = original?.reviewStatus ?? 'draft';
    const nextStatus: ReviewStatus =
      (effectiveData.reviewStatus as ReviewStatus | undefined) ?? previousStatus;

    if (req.user && isUserWithRoles(req.user)) {
      const admin = isGlobalAdmin(req.user);
      const canEdit = canEditTenant(req.user, tenantId);
      const canReview = canReviewTenant(req.user, tenantId);
      const canTranslate = canTranslateTenant(req.user, tenantId);

      if (!admin) {
        if (operation === 'create') {
          if (!canEdit) {
            throw new APIError(
              'Only Admins and Editors can create pages or news.',
              403,
              undefined,
              true,
            );
          }
          if (!canReview) {
            assertNonReviewerTransitionAllowed(
              previousStatus,
              nextStatus,
              operation,
              data._status,
              data.published,
              original?._status,
            );
            data.reviewedBy = null;
            data.reviewedAt = null;
          }
        } else {
          if (!canEdit && !canReview && !canTranslate) {
            throw new APIError(
              'You do not have permission to update this document.',
              403,
              undefined,
              true,
            );
          }

          if (!canReview) {
            assertNonReviewerTransitionAllowed(
              previousStatus,
              nextStatus,
              operation,
              data._status,
              data.published,
              original?._status,
            );
            data.reviewedBy = extractRelationId(original?.reviewedBy);
            data.reviewedAt = original?.reviewedAt ?? null;
          }

          const collectionConfig = req.payload.collections[collectionSlug]?.config;

          if (canReview && !canEdit && !canTranslate && collectionConfig) {
            assertOnlyAllowedFieldsChanged({
              allowedTopLevelFields: reviewerAllowedFields,
              data: effectiveData,
              errorMessage: `Reviewers may only update review and publication fields on ${collectionSlug}.`,
              fields: collectionConfig.fields,
              originalDoc: original,
            });
          } else if (canTranslate && !canEdit && collectionConfig) {
            assertOnlyLocalizedFieldsChanged({
              allowedNonLocalizedFields: canReview
                ? reviewerAllowedFields
                : translatorAllowedFields,
              data: effectiveData,
              errorMessage: `Translators may only update localized fields on ${collectionSlug}.`,
              fields: collectionConfig.fields,
              originalDoc: original,
            });

            if (
              !canReview ||
              hasAnyLocalizedFieldChanged({
                data: effectiveData,
                fields: collectionConfig.fields,
                originalDoc: original,
              })
            ) {
              if (!canTranslateLocale(req.user, req.locale)) {
                throw new APIError(
                  'Translators may only update their assigned locales.',
                  403,
                  undefined,
                  true,
                );
              }
            }
          }
        }
      }

      if (
        (admin || canReview) &&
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
