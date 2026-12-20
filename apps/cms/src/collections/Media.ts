import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CollectionConfig } from 'payload';
import {
  canUpdateLocalizedField,
  captureRawUpdateDataHook,
  createEditorCreateAccess,
  createEditorOrTranslatorUpdateAccess,
  createTranslatorBeforeChangeGuard,
} from '../access/guards.ts';
import { buildTenantScopedAccess } from '../access/roles.ts';
import { createAuditHooks } from '../hooks/auditLog.ts';

const auditHooks = createAuditHooks('media');

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'alt', 'mimeType', 'updatedAt'],
  },
  access: {
    // Public read supports direct storefront media metadata/URL resolution;
    // multiTenantPlugin scopes authenticated Country users to their assigned tenant(s).
    read: () => true,
    create: createEditorCreateAccess(),
    update: createEditorOrTranslatorUpdateAccess(),
    delete: ({ req }) =>
      buildTenantScopedAccess(req.user, {
        allowGlobalRoles: ['global-editor', 'global-reviewer'],
        allowTenantRoles: ['editor', 'reviewer'],
      }),
  },
  hooks: {
    beforeOperation: [captureRawUpdateDataHook('media')],
    beforeChange: [
      createTranslatorBeforeChangeGuard({
        collectionSlug: 'media',
        blockUploadFile: true,
        allowedNonLocalizedFields: ['url', 'thumbnailURL'],
      }),
    ],
    afterChange: [auditHooks.afterChange],
    afterDelete: [auditHooks.afterDelete],
  },
  upload: {
    staticDir: path.resolve(dirname, '../../media'),
    adminThumbnail: 'thumbnail',
    crop: true,
    focalPoint: true,
    mimeTypes: ['image/*', 'application/pdf'],
    imageSizes: [
      {
        name: 'thumbnail',
        width: 400,
        height: 300,
        position: 'centre',
      },
      {
        name: 'card',
        width: 768,
        height: 512,
        position: 'centre',
      },
      {
        name: 'hero',
        width: 1600,
        height: 900,
        position: 'centre',
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
      admin: {
        description: 'Accessible alternative text describing the media asset (falls back to en).',
      },
    },
    {
      name: 'caption',
      type: 'textarea',
      localized: true,
      access: {
        update: canUpdateLocalizedField,
      },
    },
  ],
};
