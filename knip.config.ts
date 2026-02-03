import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  ignoreWorkspaces: [],
  ignoreDependencies: ['@workspace/*', 'eslint-*', 'postcss', '@types/*', 'drizzle-kit'],
  drizzle: false,
  workspaces: {
    '.': {
      entry: ['apps/*/src/index.ts'],
      project: ['**/*.ts', '**/*.tsx'],
      ignore: ['**/drizzle.config.ts', '**/codegen.ts', '**/knip.config.ts'],
    },
    'apps/web': {
      entry: [
        'src/db/schema.ts',
        'src/scripts/**/*.ts',
        'src/lib/graphql/**/*.ts',
        'src/app/**/*.{ts,tsx}',
        'src/instrumentation.ts',
      ],
      project: ['src/**/*.{ts,tsx}', '!src/**/*.test.{ts,tsx}', '!src/**/*.spec.{ts,tsx}'],
      ignore: [
        '.next/**',
        'drizzle/**',
        '**/*.d.ts',
        'next-env.d.ts',
        'drizzle.config.ts',
        'codegen.ts',
        'knip.config.ts',
      ],
      ignoreDependencies: ['eslint-*', 'postcss', 'drizzle-kit', '@graphql-codegen/*'],
    },
    'packages/*': {
      entry: ['src/index.ts', 'src/components/**/*.tsx'],
      project: ['src/**/*.{ts,tsx}', '!src/**/*.test.{ts,tsx}', '!src/**/*.spec.{ts,tsx}'],
    },
  },
  ignore: [
    '**/node_modules/**',
    '**/.next/**',
    '**/dist/**',
    '**/build/**',
    '**/*.d.ts',
    '**/drizzle.config.ts',
    '**/codegen.ts',
    '**/knip.config.ts',
  ],
  ignoreExportsUsedInFile: true,
  rules: {
    files: 'warn',
    dependencies: 'warn',
    devDependencies: 'warn',
    exports: 'error',
    types: 'error',
    unlisted: 'warn',
    duplicates: 'warn',
  },
};

export default config;
