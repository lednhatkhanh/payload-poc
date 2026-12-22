import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { index } from '@payloadcms/db-postgres/drizzle/pg-core';
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { gcsStorage } from '@payloadcms/storage-gcs';
import { buildConfig } from 'payload';
import sharp from 'sharp';
import type { Config } from '../../../packages/payload-types/src/payload-types.ts';
import { hasGlobalTenantAccess, isGlobalAdmin } from './access/roles.ts';
import { AuditLogs } from './collections/AuditLogs.ts';
import { Media } from './collections/Media.ts';
import { Navigation } from './collections/Navigation.ts';
import { News } from './collections/News.ts';
import { Pages } from './collections/Pages.ts';
import { SiteSettings } from './collections/SiteSettings.ts';
import { Tenants } from './collections/Tenants.ts';
import { Users } from './collections/Users.ts';
import { normalizeDatabaseUrl } from './lib/database.ts';
import { buildLivePreviewUrl, resolveAllowedOrigins, resolveCmsServerUrl } from './lib/preview.ts';
import { migrations } from './migrations/index.ts';
import { shippingFormBuilderPlugin } from './plugins/formBuilder.ts';
import { shippingMcpPlugin } from './plugins/mcp.ts';
import { canQueueEditorialJobs, notifyEditorialReviewTask } from './workflows/editorialReview.ts';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const allowedOrigins = resolveAllowedOrigins();
const cmsServerUrl = resolveCmsServerUrl();

const gcsBucket = process.env.GCS_BUCKET;
const gcsApiEndpoint = process.env.GCS_API_ENDPOINT;
const gcsEmulatorHost = process.env.STORAGE_EMULATOR_HOST;
const gcsPublicBaseUrl = process.env.GCS_PUBLIC_BASE_URL?.replace(/\/$/, '');
const isGcsEnabled = Boolean(gcsBucket || gcsApiEndpoint || gcsEmulatorHost);

const parsedPoolMax = Number.parseInt(process.env.DB_POOL_MAX ?? '10', 10);
const poolMax = Number.isFinite(parsedPoolMax) && parsedPoolMax > 0 ? parsedPoolMax : 10;

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeDashboard: [
        '@/components/AdminBanner.tsx#AdminBanner',
        '@/components/PendingReviewsWidget.tsx#PendingReviewsWidget',
      ],
    },
    livePreview: {
      collections: ['pages', 'news'],
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
      url: async ({ collectionConfig, data, locale, req }) =>
        buildLivePreviewUrl({
          collectionSlug: collectionConfig?.slug,
          data,
          locale: locale.code,
          req,
        }),
    },
  },
  collections: [Users, Tenants, Media, Pages, News, SiteSettings, Navigation, AuditLogs],
  cors: allowedOrigins,
  csrf: allowedOrigins,
  serverURL: cmsServerUrl,
  db: postgresAdapter({
    afterSchemaInit: [
      ({ extendTable, schema }) => {
        const newsTable = schema.tables.news;
        if (newsTable) {
          extendTable({
            table: newsTable,
            extraConfig: (table) => ({
              newsTenantPublishedDateIdx: index('news_tenant_published_published_at_idx').on(
                table.tenant,
                table.published,
                table.publishedAt,
              ),
            }),
          });
        }
        return schema;
      },
    ],
    migrationDir: path.resolve(dirname, 'migrations'),
    pool: {
      connectionString: normalizeDatabaseUrl(
        process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/payload_dev',
      ),
      connectionTimeoutMillis: 15_000,
      idleTimeoutMillis: 10_000,
      max: poolMax,
    },
    prodMigrations: migrations,
    push: process.env.NODE_ENV !== 'production',
  }),
  editor: lexicalEditor(),
  jobs: {
    access: {
      queue: ({ req }) => canQueueEditorialJobs(req.user),
      run: ({ req }) => canQueueEditorialJobs(req.user),
      cancel: ({ req }) => canQueueEditorialJobs(req.user),
    },
    tasks: [notifyEditorialReviewTask],
  },
  localization: {
    locales: [
      { label: 'English', code: 'en' },
      { label: 'Tiếng Việt', code: 'vi' },
      { label: '日本語', code: 'ja' },
    ],
    defaultLocale: 'en',
    defaultLocalePublishOption: 'active',
    fallback: true,
  },
  plugins: [
    shippingFormBuilderPlugin,
    shippingMcpPlugin,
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
              { label: 'Country Editor', value: 'editor' },
              { label: 'Country Reviewer', value: 'reviewer' },
              { label: 'Country Translator', value: 'translator' },
            ],
          },
        ],
      },
      collections: {
        media: {},
        pages: {},
        news: {},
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
    gcsStorage({
      enabled: isGcsEnabled,
      bucket: gcsBucket ?? 'one-poc-media',
      options: {
        ...(process.env.GCS_PROJECT_ID ? { projectId: process.env.GCS_PROJECT_ID } : {}),
        ...(gcsApiEndpoint ? { apiEndpoint: gcsApiEndpoint } : {}),
      },
      collections: {
        media: {
          disablePayloadAccessControl: true,
          prefix: 'media',
          ...(gcsPublicBaseUrl
            ? {
                generateFileURL: ({ filename: file, prefix }) => {
                  const segments = [prefix, file].filter(Boolean).join('/').split('/');
                  const encodedPath = segments
                    .map((segment) => encodeURIComponent(segment))
                    .join('/');
                  return `${gcsPublicBaseUrl}/${encodedPath}`;
                },
              }
            : {}),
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
