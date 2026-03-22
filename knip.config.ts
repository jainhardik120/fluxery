import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  ignoreDependencies: ['eslint-*'],
  drizzle: false,
  workspaces: {
    'apps/docs': {
      ignoreFiles: ['src/content/**/_meta.tsx'],
    },
    'apps/web': {
      entry: ['src/db/schema.ts', 'src/scripts/**/*.ts'],
      project: ['src/**/*.{ts,tsx}'],
      ignoreBinaries: ['email'],
      ignoreDependencies: ['@tailwindcss/postcss'],
    },
    'packages/ui': {
      project: ['src/**/*.{ts,tsx}'],
      ignoreDependencies: [
        'postcss-load-config',
        '@tailwindcss/postcss',
        'next-themes',
        'react-hook-form',
      ],
    },
    'packages/workflow-editor-core': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/workflow-editor-inngest-backend': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/workflow-editor-plugins': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
      ignore: [
        'src/runs/inngest-graphql/graphql.ts',
        'src/runs/inngest-graphql/queries.graphql.ts',
      ],
    },
    'packages/workflow-editor-schemas': {
      project: ['src/**/*.{ts,tsx}'],
      includeEntryExports: true,
    },
    'packages/workflow-editor-ui': {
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
