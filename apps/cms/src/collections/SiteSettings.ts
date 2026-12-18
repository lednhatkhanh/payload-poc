import type { CollectionConfig } from 'payload';
import { isGlobalAdmin } from '../access/roles.ts';

export const SiteSettings: CollectionConfig = {
  slug: 'site-settings',
  admin: {
    useAsTitle: 'siteTitle',
    defaultColumns: ['siteTitle', 'supportEmail', 'updatedAt'],
  },
  access: {
    read: () => true,
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => isGlobalAdmin(req.user),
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
  ],
};
