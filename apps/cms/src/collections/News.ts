import { type CollectionConfig, ValidationError } from 'payload';
import {
  canUpdateLocalizedField,
  canUpdateNonLocalizedField,
  canUpdatePublishDateField,
  captureRawUpdateDataHook,
} from '../access/guards.ts';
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

const auditHooks = createAuditHooks('news');

export const NEWS_CATEGORIES = [
  { label: 'Customer Advisory', value: 'advisory' },
  { label: 'Service Update', value: 'service-update' },
  { label: 'Press Release', value: 'press-release' },
  { label: 'Local Notice', value: 'local-notice' },
  { label: 'Sustainability', value: 'sustainability' },
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number]['value'];

export const News: CollectionConfig = {
  slug: 'news',
  admin: {
    useAsTitle: 'title',
    defaultColumns: [
      'title',
      'slug',
      'category',
      'reviewStatus',
      '_status',
      'published',
      'publishedAt',
      'updatedAt',
    ],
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
    beforeOperation: [captureRawUpdateDataHook('news')],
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
          collection: 'news',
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
            collection: 'news',
            errors: [
              {
                message: `A news article with slug "${slug}" already exists for this tenant.`,
                path: 'slug',
              },
            ],
          });
        }

        return data;
      },
    ],
    beforeChange: [createEditorialBeforeChangeHook('news')],
    afterChange: [
      createEditorialAfterChangeHook('news'),
      auditHooks.afterChange,
      createRevalidateAfterChangeHook('news'),
    ],
    afterDelete: [auditHooks.afterDelete, createRevalidateAfterDeleteHook('news')],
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
      name: 'category',
      type: 'select',
      required: true,
      index: true,
      options: [...NEWS_CATEGORIES],
      access: {
        update: canUpdateNonLocalizedField,
      },
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      index: true,
      access: {
        update: canUpdatePublishDateField,
      },
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    ...editorialReviewFields,
    {
      name: 'featuredImage',
      type: 'upload',
      relationTo: 'media',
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
    },
  ],
};
