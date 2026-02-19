import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  ignoreDependencies: ['eslint-*', '@types/*'],
  drizzle: false,
  workspaces: {
    'apps/web': {
      entry: ['src/db/schema.ts', 'src/scripts/**/*.ts'],
      project: ['src/**/*.{ts,tsx}'],
      ignoreBinaries: ['email'],
      ignoreDependencies: ['@tailwindcss/postcss'],
    },
    'packages/ui': {
      entry: ['src/components/**/*.tsx', 'src/lib/**/*.ts', 'src/hooks/**/*.ts'],
      project: ['src/**/*.{ts,tsx}'],
      ignoreDependencies: [
        'postcss-load-config',
        '@tailwindcss/postcss',
        'next-themes',
        'react-hook-form',
      ],
    },
    'packages/workflow-editor': {
      project: ['src/**/*.{ts,tsx}'],
      ignoreDependencies: ['@ai-sdk/react', '@monaco-editor/react', 'ai', 'monaco-editor'],
      ignore: ['src/inngest-graphql/graphql.ts', 'src/inngest-graphql/queries.graphql.ts'],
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
