import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(dirname, 'src'),
      '@payload-config': path.resolve(dirname, 'src/payload.config.ts'),
    },
  },
  test: {
    environment: 'node',
    fileParallelism: false,
    globalSetup: ['./vitest.global-setup.ts'],
    hookTimeout: 60_000,
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./vitest.setup.ts'],
    teardownTimeout: 30_000,
    testTimeout: 30_000,
  },
});
