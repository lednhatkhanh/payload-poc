import { formBuilderPlugin } from '@payloadcms/plugin-form-builder';
import { type CollectionBeforeChangeHook, ValidationError } from 'payload';
import { createAuditHooks } from '../hooks/auditLog.ts';
import { extractRelationId } from '../lib/relations.ts';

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
      create: ({ req }) => Boolean(req.user),
      update: ({ req }) => Boolean(req.user),
      delete: ({ req }) => Boolean(req.user),
    },
    hooks: {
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
        defaultValue: true,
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
      read: ({ req }) => req.user?.collection === req.payload.config.admin.user,
      update: () => false,
      delete: ({ req }) => Boolean(req.user),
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
