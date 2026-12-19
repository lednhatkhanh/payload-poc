import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(dirname, '../../'),
  reactCompiler: true,
  experimental: {
    turbopackRustReactCompiler: true,
  },
  redirects: async () => [
    {
      source: '/',
      destination: '/admin',
      permanent: false,
    },
  ],
};

export default withPayload(nextConfig);
