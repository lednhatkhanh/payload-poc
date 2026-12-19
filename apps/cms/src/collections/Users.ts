import type { CollectionConfig } from 'payload';
import { isGlobalAdmin } from '../access/roles.ts';
import { createAuditHooks } from '../hooks/auditLog.ts';
import { resolveAuthCookieOptions } from '../lib/preview.ts';

const auditHooks = createAuditHooks('users');
const authCookies = resolveAuthCookieOptions();

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    cookies: authCookies,
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'globalRoles'],
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => isGlobalAdmin(req.user),
    update: ({ req, id }) => isGlobalAdmin(req.user) || Boolean(req.user && req.user.id === id),
    delete: ({ req }) => isGlobalAdmin(req.user),
  },
  hooks: {
    afterChange: [auditHooks.afterChange],
    afterDelete: [auditHooks.afterDelete],
    afterLogin: [auditHooks.afterLogin],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
    },
    {
      name: 'globalRoles',
      type: 'select',
      hasMany: true,
      saveToJWT: true,
      access: {
        create: ({ req }) => isGlobalAdmin(req.user),
        update: ({ req }) => isGlobalAdmin(req.user),
      },
      options: [
        { label: 'Global Admin', value: 'global-admin' },
        { label: 'Global Reviewer', value: 'global-reviewer' },
      ],
    },
  ],
};
