import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(dirname, '../../'),
  reactCompiler: true,
  transpilePackages: ['@repo/ui'],
  experimental: {
    turbopackRustReactCompiler: true,
  },
  redirects: async () => [
    {
      source: '/',
      destination: '/en',
      permanent: false,
    },
  ],
};

export default nextConfig;
