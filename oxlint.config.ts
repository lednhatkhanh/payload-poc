import { defineConfig } from 'oxlint';

export default defineConfig({
  options: {
    typeAware: true,
    typeCheck: true,
  },
  plugins: ['typescript', 'react', 'nextjs', 'jsx-a11y', 'vitest', 'import'],
  jsPlugins: ['@shadcn/lint'],
  settings: {
    shadcn: {
      componentImports: ['^@repo/ui(/|$)'],
      themeImports: ['^@repo/ui/'],
    },
    next: {
      rootDir: ['apps/web', 'apps/cms'],
    },
  },
  categories: {
    correctness: 'error',
  },
  rules: {
    'typescript/no-floating-promises': 'error',
    'typescript/no-misused-promises': 'error',
    'import/extensions': [
      'error',
      'always',
      {
        ignorePackages: true,
      },
    ],
    'shadcn/no-restyle': ['error', { allow: ['layout'] }],
    'shadcn/no-raw-colors': 'error',
    'shadcn/no-arbitrary-values': 'error',
    'shadcn/no-inline-styles': 'error',
    'shadcn/no-unknown-classes': 'error',
    'shadcn/require-static-classes': 'error',
  },
  ignorePatterns: [
    '**/node_modules/**',
    '**/.next/**',
    '**/.turbo/**',
    '**/dist/**',
    '.agents/**',
    'playwright-report/**',
    'test-results/**',
    '.playwright-cli/**',
    'apps/cms/src/app/(payload)/admin/importMap.js',
    'packages/payload-types/src/payload-types.ts',
  ],
  overrides: [
    {
      files: ['e2e/**/*.ts'],
      rules: {
        'vitest/expect-expect': 'off',
        'vitest/no-conditional-expect': 'off',
        'vitest/no-conditional-in-test': 'off',
        'vitest/valid-expect': 'off',
        'vitest/no-focused-tests': 'off',
        'vitest/no-disabled-tests': 'off',
        'vitest/no-identical-title': 'off',
      },
    },
    {
      files: ['packages/ui/src/**'],
      rules: {
        'shadcn/no-restyle': 'off',
      },
    },
    {
      files: ['apps/cms/src/app/(payload)/**'],
      rules: {
        'shadcn/no-restyle': 'off',
        'import/extensions': 'off',
      },
    },
    {
      files: ['apps/cms/src/migrations/**'],
      rules: {
        'import/extensions': 'off',
      },
    },
    {
      files: ['**/*.config.{ts,mts,mjs,js}'],
      rules: {
        'import/extensions': 'off',
      },
    },
  ],
});
