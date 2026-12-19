import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

function resolveFrameAncestors(): string {
  const sources = new Set<string>(["'self'"]);
  for (const raw of [process.env.NEXT_PUBLIC_CMS_URL, process.env.CMS_URL]) {
    if (raw) {
      try {
        sources.add(new URL(raw).origin);
      } catch {
        // Ignore malformed env values so build doesn't fail silently on unrelated inputs.
      }
    }
  }
  if (sources.size === 1) {
    sources.add('http://localhost:3001');
  }
  if (process.env.NODE_ENV !== 'production') {
    for (const src of Array.from(sources)) {
      if (src.startsWith('http://localhost:')) {
        sources.add(src.replace('http://localhost:', 'http://127.0.0.1:'));
      } else if (src.startsWith('http://127.0.0.1:')) {
        sources.add(src.replace('http://127.0.0.1:', 'http://localhost:'));
      }
    }
  }
  return Array.from(sources).join(' ');
}

const frameAncestors = resolveFrameAncestors();

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(dirname, '../../'),
  reactCompiler: true,
  transpilePackages: ['@repo/ui'],
  experimental: {
    turbopackRustReactCompiler: true,
  },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: `frame-ancestors ${frameAncestors};`,
        },
      ],
    },
  ],
  redirects: async () => [
    {
      source: '/',
      destination: '/en',
      permanent: false,
    },
  ],
};

export default nextConfig;
