import type { CollectionConfig } from 'payload';
import { getCountryAdminTenantIds, isGlobalAdmin } from '../access/roles.ts';

export const AUDIT_LOG_ACTIONS = [
  { label: 'Create', value: 'create' },
  { label: 'Update', value: 'update' },
  { label: 'Delete', value: 'delete' },
  { label: 'Login', value: 'login' },
] as const;

export const AuditLogs: CollectionConfig = {
  slug: 'audit-logs',
  admin: {
    useAsTitle: 'action',
    defaultColumns: [
      'timestamp',
      'action',
      'targetCollection',
      'documentId',
      'actorEmail',
      'tenant',
    ],
    description: 'Immutable append-only log of document mutations and user logins.',
  },
  access: {
    create: () => false,
    update: () => false,
    delete: () => false,
    read: ({ req }) => {
      if (!req.user) {
        return false;
      }

      if (isGlobalAdmin(req.user)) {
        return true;
      }

      const countryAdminTenantIds = getCountryAdminTenantIds(req.user);
      if (countryAdminTenantIds.length === 0) {
        return false;
      }

      return {
        tenant: {
          in: countryAdminTenantIds,
        },
      };
    },
  },
  fields: [
    {
      name: 'action',
      type: 'select',
      required: true,
      index: true,
      options: [...AUDIT_LOG_ACTIONS],
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'targetCollection',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'documentId',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'actor',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'actorEmail',
      type: 'text',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'tenant',
      type: 'relationship',
      relationTo: 'tenants',
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'metadata',
      type: 'json',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'timestamp',
      type: 'date',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
  ],
};
