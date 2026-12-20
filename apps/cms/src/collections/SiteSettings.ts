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

export const SiteSettings: CollectionConfig = {
  slug: 'site-settings',
  admin: {
    useAsTitle: 'siteTitle',
    defaultColumns: ['siteTitle', 'supportEmail', 'updatedAt'],
  },
  access: {
    read: () => true,
    create: createEditorCreateAccess(),
    update: createEditorOrTranslatorUpdateAccess(),
    delete: ({ req }) => isGlobalAdmin(req.user),
  },
  hooks: {
    beforeOperation: [captureRawUpdateDataHook('site-settings')],
    beforeChange: [
      createTranslatorBeforeChangeGuard({
        collectionSlug: 'site-settings',
      }),
    ],
  },
  fields: [
    {
      name: 'siteTitle',
      type: 'text',
      required: true,
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
    {
      name: 'tagline',
      type: 'text',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
    {
      name: 'supportEmail',
      type: 'email',
      access: {
        update: canUpdateNonLocalizedField,
      },
    },
    {
      name: 'supportPhone',
      type: 'text',
      access: {
        update: canUpdateNonLocalizedField,
      },
    },
    {
      name: 'officeHours',
      type: 'text',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
    {
      name: 'announcementBanner',
      type: 'text',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      access: {
        update: canUpdateNonLocalizedField,
      },
      admin: {
        description: 'Tenant brand mark rendered in the portal header.',
      },
    },
    {
      name: 'heroImage',
      type: 'upload',
      relationTo: 'media',
      access: {
        update: canUpdateNonLocalizedField,
      },
      admin: {
        description: 'Tenant hero banner image rendered on the portal landing section.',
      },
    },
  ],
};
