import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { buildConfig } from 'payload';
import sharp from 'sharp';
import type { Config } from '../../../packages/payload-types/src/payload-types.ts';
import { hasGlobalTenantAccess, isGlobalAdmin } from './access/roles.ts';
import { Navigation } from './collections/Navigation.ts';
import { Pages } from './collections/Pages.ts';
import { SiteSettings } from './collections/SiteSettings.ts';
import { Tenants } from './collections/Tenants.ts';
import { Users } from './collections/Users.ts';
import { migrations } from './migrations/index.ts';
import { shippingFormBuilderPlugin } from './plugins/formBuilder.ts';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const webOrigin = process.env.WEB_URL ?? 'http://localhost:3000';

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeDashboard: ['@/components/AdminBanner.tsx#AdminBanner'],
    },
  },
  collections: [Users, Tenants, Pages, SiteSettings, Navigation],
  cors: [webOrigin],
  csrf: [webOrigin],
  db: postgresAdapter({
    migrationDir: path.resolve(dirname, 'migrations'),
    pool: {
      connectionString:
        process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/payload_dev',
    },
    prodMigrations: migrations,
    push: process.env.NODE_ENV !== 'production',
  }),
  editor: lexicalEditor(),
  localization: {
    locales: [
      { label: 'English', code: 'en' },
      { label: 'Tiếng Việt', code: 'vi' },
      { label: '日本語', code: 'ja' },
    ],
    defaultLocale: 'en',
    fallback: true,
  },
  plugins: [
    shippingFormBuilderPlugin,
    multiTenantPlugin<Config>({
      tenantsSlug: 'tenants',
      userHasAccessToAllTenants: hasGlobalTenantAccess,
      tenantsArrayField: {
        includeDefaultField: true,
        arrayFieldAccess: {
          create: ({ req }) => isGlobalAdmin(req.user),
          update: ({ req }) => isGlobalAdmin(req.user),
        },
        rowFields: [
          {
            name: 'roles',
            type: 'select',
            hasMany: true,
            required: true,
            defaultValue: ['editor'],
            saveToJWT: true,
            options: [
              { label: 'Country Admin', value: 'country-admin' },
              { label: 'Editor', value: 'editor' },
              { label: 'Reviewer', value: 'reviewer' },
            ],
          },
        ],
      },
      collections: {
        pages: {},
        forms: {},
        'form-submissions': {
          customTenantField: true,
        },
        'site-settings': {
          isGlobal: true,
        },
        navigation: {
          isGlobal: true,
        },
      },
    }),
  ],
  secret: process.env.PAYLOAD_SECRET ?? 'dev-payload-secret-key-min-32-chars!!',
  sharp,
  typescript: {
    declare: false,
    outputFile: path.resolve(dirname, '../../../packages/payload-types/src/payload-types.ts'),
  },
});
