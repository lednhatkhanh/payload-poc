import type { CollectionConfig } from 'payload';
import {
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
    },
    {
      name: 'tagline',
      type: 'text',
      localized: true,
    },
    {
      name: 'supportEmail',
      type: 'email',
    },
    {
      name: 'supportPhone',
      type: 'text',
    },
    {
      name: 'officeHours',
      type: 'text',
      localized: true,
    },
    {
      name: 'announcementBanner',
      type: 'text',
      localized: true,
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Tenant brand mark rendered in the portal header.',
      },
    },
    {
      name: 'heroImage',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Tenant hero banner image rendered on the portal landing section.',
      },
    },
  ],
};
