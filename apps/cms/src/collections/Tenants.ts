import type { CollectionConfig } from 'payload';
import { isGlobalAdmin } from '../access/roles.ts';
import { createAuditHooks } from '../hooks/auditLog.ts';

const auditHooks = createAuditHooks('tenants');

export const SHIPPING_REGION_OPTIONS = [
  { label: 'Africa', value: 'africa' },
  { label: 'Asia', value: 'asia' },
  { label: 'Europe', value: 'europe' },
  { label: 'Latin America', value: 'latin-america' },
  { label: 'Middle East', value: 'middle-east' },
  { label: 'North America', value: 'north-america' },
  { label: 'Oceania', value: 'oceania' },
] as const;

export const LOCALE_OPTIONS = [
  { label: 'English', value: 'en' },
  { label: 'Tiếng Việt', value: 'vi' },
  { label: '日本語', value: 'ja' },
] as const;

export const Tenants: CollectionConfig = {
  slug: 'tenants',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'countryCode', 'region', 'isGlobal'],
  },
  access: {
    // Public read enables Next.js storefront directory & country lookup;
    // multiTenantPlugin restricts authenticated Country users to their assigned tenant(s).
    read: () => true,
    create: ({ req }) => isGlobalAdmin(req.user),
    update: ({ req }) => isGlobalAdmin(req.user),
    delete: ({ req }) => isGlobalAdmin(req.user),
  },
  hooks: {
    afterChange: [auditHooks.afterChange],
    afterDelete: [auditHooks.afterDelete],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'countryCode',
      type: 'text',
      admin: {
        description: 'ISO 3166-1 alpha-2 country code (e.g., VN, JP, US). Leave blank for Global.',
      },
    },
    {
      name: 'region',
      type: 'select',
      index: true,
      options: [...SHIPPING_REGION_OPTIONS],
      validate: (value: unknown, { data }: { data?: { isGlobal?: boolean } }): string | true => {
        if (!data?.isGlobal && !value) {
          return 'Shipping region is required for country tenants.';
        }
        return true;
      },
    },
    {
      name: 'isGlobal',
      type: 'checkbox',
      defaultValue: false,
      index: true,
    },
    {
      name: 'defaultLocale',
      type: 'select',
      required: true,
      defaultValue: 'en',
      options: [...LOCALE_OPTIONS],
    },
    {
      name: 'enabledLocales',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['en'],
      options: [...LOCALE_OPTIONS],
    },
  ],
};
