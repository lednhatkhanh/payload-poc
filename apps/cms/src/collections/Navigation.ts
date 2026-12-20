import type { CollectionConfig } from 'payload';
import {
  canUpdateLocalizedField,
  canUpdateNonLocalizedField,
  captureRawUpdateDataHook,
  createEditorCreateAccess,
  createEditorOrTranslatorUpdateAccess,
  createTranslatorBeforeChangeGuard,
} from '../access/guards.ts';
import { isGlobalAdmin } from '../access/roles.ts';

export const Navigation: CollectionConfig = {
  slug: 'navigation',
  admin: {
    defaultColumns: ['id', 'updatedAt'],
  },
  access: {
    read: () => true,
    create: createEditorCreateAccess(),
    update: createEditorOrTranslatorUpdateAccess(),
    delete: ({ req }) => isGlobalAdmin(req.user),
  },
  hooks: {
    beforeOperation: [captureRawUpdateDataHook('navigation')],
    beforeChange: [
      createTranslatorBeforeChangeGuard({
        collectionSlug: 'navigation',
      }),
    ],
  },
  fields: [
    {
      name: 'items',
      type: 'array',
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          localized: true,
          access: {
            update: canUpdateLocalizedField,
          },
        },
        {
          name: 'href',
          type: 'text',
          required: true,
          access: {
            update: canUpdateNonLocalizedField,
          },
        },
        {
          name: 'openInNewTab',
          type: 'checkbox',
          defaultValue: false,
          access: {
            update: canUpdateNonLocalizedField,
          },
        },
      ],
    },
    {
      name: 'footerLinks',
      type: 'array',
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          localized: true,
          access: {
            update: canUpdateLocalizedField,
          },
        },
        {
          name: 'href',
          type: 'text',
          required: true,
          access: {
            update: canUpdateNonLocalizedField,
          },
        },
      ],
    },
  ],
};
