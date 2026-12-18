import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { buildConfig } from 'payload';
import sharp from 'sharp';
import { Pages } from './collections/Pages.ts';
import { Users } from './collections/Users.ts';
import { migrations } from './migrations/index.ts';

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
  collections: [Users, Pages],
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
  secret: process.env.PAYLOAD_SECRET ?? 'dev-payload-secret-key-min-32-chars!!',
  sharp,
  typescript: {
    declare: false,
    outputFile: path.resolve(dirname, '../../../packages/payload-types/src/payload-types.ts'),
  },
});
