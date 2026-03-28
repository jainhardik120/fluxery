import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  ignoreDependencies: ['eslint-*'],
  drizzle: false,
  workspaces: {
    'apps/docs': {
      ignoreFiles: ['src/content/**/_meta.tsx'],
    },
    'apps/fluxery': {
      entry: ['src/db/schema.ts', 'src/scripts/**/*.ts'],
      project: ['src/**/*.{ts,tsx}'],
      ignoreBinaries: ['email'],
      ignoreDependencies: ['@tailwindcss/postcss'],
    },
    'packages/fluxery-design-system': {
      project: ['src/**/*.{ts,tsx}'],
      ignoreDependencies: [
        'postcss-load-config',
        '@tailwindcss/postcss',
        'next-themes',
        'react-hook-form',
      ],
    },
    'packages/fluxery-core': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/fluxery-inngest': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/fluxery-plugins': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
      ignore: [
        'src/runs/inngest-graphql/graphql.ts',
        'src/runs/inngest-graphql/queries.graphql.ts',
      ],
    },
    'packages/fluxery-schemas': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/fluxery-ui': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/eslint-config': {
      entry: ['*.js'],
      project: ['**/*.js'],
    },
    'packages/typescript-config': {
      entry: ['*.json'],
      project: ['**/*.json'],
      ignoreDependencies: ['next'],
    },
  },
};

export default config;
