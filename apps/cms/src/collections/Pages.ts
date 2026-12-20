import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical';
import { type CollectionConfig, ValidationError } from 'payload';
import {
  canUpdateLocalizedField,
  canUpdateNonLocalizedField,
  captureRawUpdateDataHook,
} from '../access/guards.ts';
import { shippingEmbeddedBlocks, shippingPageBlocks } from '../blocks/index.ts';
import { createAuditHooks } from '../hooks/auditLog.ts';
import {
  createRevalidateAfterChangeHook,
  createRevalidateAfterDeleteHook,
} from '../hooks/revalidate.ts';
import { extractRelationId } from '../lib/relations.ts';
import {
  createEditorialAfterChangeHook,
  createEditorialBeforeChangeHook,
  editorialCreateAccess,
  editorialDeleteAccess,
  editorialReadAccess,
  editorialReviewFields,
  editorialUpdateAccess,
} from '../workflows/editorialReview.ts';

const auditHooks = createAuditHooks('pages');

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'reviewStatus', '_status', 'published', 'updatedAt'],
  },
  versions: {
    maxPerDoc: 50,
    drafts: {
      autosave: false,
      schedulePublish: true,
    },
  },
  access: {
    read: editorialReadAccess,
    create: editorialCreateAccess,
    update: editorialUpdateAccess,
    delete: editorialDeleteAccess,
  },
  hooks: {
    beforeOperation: [captureRawUpdateDataHook('pages')],
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        const slug = data?.slug ?? (originalDoc as { slug?: string } | undefined)?.slug;
        const tenantId = extractRelationId(
          data?.tenant ?? (originalDoc as { tenant?: unknown } | undefined)?.tenant,
        );
        const docId = (originalDoc as { id?: number | string } | undefined)?.id;

        if (!slug || !tenantId) {
          return data;
        }

        const existing = await req.payload.find({
          collection: 'pages',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          req,
          where: {
            and: [
              { slug: { equals: slug } },
              { tenant: { equals: tenantId } },
              ...(docId !== undefined ? [{ id: { not_equals: docId } }] : []),
            ],
          },
        });

        if (existing.totalDocs > 0) {
          throw new ValidationError({
            collection: 'pages',
            errors: [
              {
                message: `A page with slug "${slug}" already exists for this tenant.`,
                path: 'slug',
              },
            ],
          });
        }

        return data;
      },
    ],
    beforeChange: [createEditorialBeforeChangeHook('pages')],
    afterChange: [
      createEditorialAfterChangeHook('pages'),
      auditHooks.afterChange,
      createRevalidateAfterChangeHook('pages'),
    ],
    afterDelete: [auditHooks.afterDelete, createRevalidateAfterDeleteHook('pages')],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      index: true,
      access: {
        update: canUpdateNonLocalizedField,
      },
    },
    {
      name: 'summary',
      type: 'textarea',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
    {
      name: 'content',
      type: 'richText',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [
          ...defaultFeatures,
          BlocksFeature({
            blocks: shippingEmbeddedBlocks,
          }),
        ],
      }),
    },
    {
      name: 'layout',
      type: 'blocks',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
      blocks: shippingPageBlocks,
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    ...editorialReviewFields,
  ],
};
