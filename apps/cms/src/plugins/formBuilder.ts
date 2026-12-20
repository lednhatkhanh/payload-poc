import { formBuilderPlugin } from '@payloadcms/plugin-form-builder';
import { APIError, type CollectionBeforeChangeHook, ValidationError, type Where } from 'payload';
import {
  assertOnlyAllowedFieldsChanged,
  assertOnlyLocalizedFieldsChanged,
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
import { createAuditHooks } from '../hooks/auditLog.ts';
import { extractRelationId } from '../lib/relations.ts';

const FORM_REVIEWER_ALLOWED_FIELDS: ReadonlySet<string> = new Set(['published']);
const FORM_TRANSLATOR_ALLOWED_FIELDS: ReadonlySet<string> = new Set([]);

const enforceFormRoleRules: CollectionBeforeChangeHook = ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  if (!req.user || !isUserWithRoles(req.user)) {
    return data;
  }

  const original = originalDoc as
    | ({ published?: boolean; tenant?: unknown } & Record<string, unknown>)
    | undefined;
  const tenantId = extractRelationId(data.tenant ?? original?.tenant);

  if (isGlobalAdmin(req.user)) {
    return data;
  }

  const canEdit = canEditTenant(req.user, tenantId);
  const canReview = canReviewTenant(req.user, tenantId);
  const canTranslate = canTranslateTenant(req.user, tenantId);

  if (operation === 'create') {
    if (!canEdit) {
      throw new APIError('Only Admins and Editors can create forms.', 403, undefined, true);
    }
    if (data.published === true && !canReview) {
      throw new APIError('Editors cannot publish forms directly.', 403, undefined, true);
    }
    return data;
  }

  if (!canEdit && !canReview && !canTranslate) {
    throw new APIError('You do not have permission to update this form.', 403, undefined, true);
  }

  if (
    !canReview &&
    data.published !== undefined &&
    Boolean(data.published) !== Boolean(original?.published)
  ) {
    throw new APIError(
      'Only Reviewers and Admins can publish or unpublish forms.',
      403,
      undefined,
      true,
    );
  }

  const collectionConfig = req.payload.collections.forms?.config;
  if (canReview && !canEdit && !canTranslate && collectionConfig) {
    assertOnlyAllowedFieldsChanged({
      allowedTopLevelFields: FORM_REVIEWER_ALLOWED_FIELDS,
      data,
      errorMessage: 'Reviewers may only update the published state on forms.',
      fields: collectionConfig.fields,
      originalDoc: original,
    });
  } else if (canTranslate && !canEdit && collectionConfig) {
    assertOnlyLocalizedFieldsChanged({
      allowedNonLocalizedFields: canReview
        ? FORM_REVIEWER_ALLOWED_FIELDS
        : FORM_TRANSLATOR_ALLOWED_FIELDS,
      data,
      errorMessage: 'Translators may only update localized fields on forms.',
      fields: collectionConfig.fields,
      originalDoc: original,
    });

    if (
      !canReview ||
      hasAnyLocalizedFieldChanged({
        data,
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

  return data;
};

const formAuditHooks = createAuditHooks('forms');
const formSubmissionAuditHooks = createAuditHooks('form-submissions');

type FormRecord = {
  id: number | string;
  published?: boolean | null;
  tenant?: unknown;
};

/**
 * Derives and stamps `tenant` on `form-submissions` server-side from the referenced parent `form`,
 * preventing unauthenticated or spoofed client requests from writing submissions into another tenant.
 */
const stampSubmissionTenantFromForm: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== 'create' || !data) {
    return data;
  }

  const formId = extractRelationId(data.form);
  if (formId === null) {
    return data;
  }

  let parentForm: FormRecord | null = null;
  try {
    parentForm = (await req.payload.findByID({
      collection: 'forms',
      id: formId,
      depth: 0,
      overrideAccess: true,
      req,
    })) as FormRecord;
  } catch {
    parentForm = null;
  }

  if (!parentForm) {
    throw new ValidationError({
      collection: 'form-submissions',
      errors: [
        {
          message: 'Cannot create this submission because this form does not exist.',
          path: 'form',
        },
      ],
    });
  }

  if (!req.user && parentForm.published === false) {
    throw new ValidationError({
      collection: 'form-submissions',
      errors: [
        {
          message: 'Cannot submit an unpublished form.',
          path: 'form',
        },
      ],
    });
  }

  const parentTenantId = extractRelationId(parentForm.tenant);
  if (parentTenantId === null) {
    throw new ValidationError({
      collection: 'form-submissions',
      errors: [
        {
          message: 'Parent form is missing an assigned tenant.',
          path: 'form',
        },
      ],
    });
  }

  return {
    ...data,
    tenant: parentTenantId,
  };
};

/**
 * Configures `@payloadcms/plugin-form-builder` for localized (`en`/`vi`/`ja`), tenant-scoped
 * shipping forms and server-stamped public form submissions.
 */
export const shippingFormBuilderPlugin = formBuilderPlugin({
  fields: {
    checkbox: true,
    country: true,
    email: true,
    message: true,
    number: true,
    payment: false,
    radio: true,
    select: true,
    state: true,
    text: true,
    textarea: true,
  },
  formOverrides: {
    admin: {
      defaultColumns: ['title', 'slug', 'published', 'updatedAt'],
      enableRichTextRelationship: false,
      useAsTitle: 'title',
    },
    access: {
      read: ({ req }) => {
        if (req.user) {
          return true;
        }
        return {
          published: {
            equals: true,
          },
        };
      },
      create: ({ req, data }) => {
        if (!isUserWithRoles(req.user)) {
          return false;
        }
        if (isGlobalAdmin(req.user)) {
          return true;
        }
        const record = data as { published?: unknown; tenant?: unknown } | undefined;
        const tenantId = extractRelationId(record?.tenant);
        const wantsPublished = record?.published === true;

        if (tenantId !== null) {
          if (!canEditTenant(req.user, tenantId)) {
            return false;
          }
          return wantsPublished ? canReviewTenant(req.user, tenantId) : true;
        }

        const canCreateAny = isGlobalEditor(req.user) || getEditableTenantIds(req.user).length > 0;
        if (!canCreateAny) {
          return false;
        }
        if (wantsPublished) {
          return isGlobalReviewer(req.user) || getReviewableTenantIds(req.user).length > 0;
        }
        return true;
      },
      update: ({ req, data }) => {
        if (!isUserWithRoles(req.user)) {
          return false;
        }
        if (
          isTranslatorOnly(req.user) &&
          data !== undefined &&
          !canTranslateLocale(req.user, req.locale)
        ) {
          return false;
        }
        return buildTenantScopedAccess(req.user, {
          allowGlobalRoles: ['global-editor', 'global-reviewer', 'global-translator'],
          allowTenantRoles: ['editor', 'reviewer', 'translator'],
        });
      },
      delete: ({ req }) => {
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
            published: {
              equals: false,
            },
          });
        } else {
          const editableTenantIds = getEditableTenantIds(req.user);
          if (editableTenantIds.length > 0) {
            clauses.push({
              and: [{ tenant: { in: editableTenantIds } }, { published: { equals: false } }],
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
      },
    },
    hooks: {
      beforeChange: [enforceFormRoleRules],
      afterChange: [formAuditHooks.afterChange],
      afterDelete: [formAuditHooks.afterDelete],
    },
    fields: ({ defaultFields }) => [
      ...defaultFields.map((field) => {
        if ('name' in field && field.name === 'title' && field.type === 'text') {
          return {
            ...field,
            localized: true,
          };
        }
        return field;
      }),
      {
        name: 'slug',
        type: 'text',
        index: true,
        admin: {
          position: 'sidebar',
          description: 'Optional stable form identifier per tenant (e.g. bl-amendment).',
        },
      },
      {
        name: 'published',
        type: 'checkbox',
        defaultValue: false,
        admin: {
          position: 'sidebar',
        },
      },
    ],
  },
  formSubmissionOverrides: {
    admin: {
      defaultColumns: ['form', 'tenant', 'createdAt'],
      enableRichTextRelationship: false,
    },
    access: {
      create: () => true,
      read: ({ req }) =>
        buildTenantScopedAccess(req.user, {
          allowGlobalRoles: ['global-reviewer'],
          allowTenantRoles: ['reviewer'],
        }),
      update: () => false,
      delete: ({ req }) => isGlobalAdmin(req.user),
    },
    fields: ({ defaultFields }) => [
      {
        name: 'tenant',
        type: 'relationship',
        relationTo: 'tenants',
        index: true,
        validate: (value: unknown) => (value ? true : 'Parent form tenant is required.'),
        access: {
          // Derived strictly server-side from parent form; ignore any client-supplied tenant.
          create: () => false,
          update: () => false,
        },
        admin: {
          allowCreate: false,
          allowEdit: false,
          disableGroupBy: true,
          disableListColumn: true,
          disableListFilter: true,
          position: 'sidebar',
          readOnly: true,
        },
      },
      ...defaultFields,
    ],
    hooks: {
      beforeChange: [stampSubmissionTenantFromForm],
      afterChange: [formSubmissionAuditHooks.afterChange],
      afterDelete: [formSubmissionAuditHooks.afterDelete],
    },
  },
});
