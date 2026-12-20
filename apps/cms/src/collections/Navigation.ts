import type { CollectionConfig } from 'payload';
import {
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
        },
        {
          name: 'href',
          type: 'text',
          required: true,
        },
        {
          name: 'openInNewTab',
          type: 'checkbox',
          defaultValue: false,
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
        },
        {
          name: 'href',
          type: 'text',
          required: true,
        },
      ],
    },
  ],
};
