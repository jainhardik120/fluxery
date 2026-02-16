import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  ignoreDependencies: ['eslint-*', '@types/*', 'postcss'],
  ignore: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/build/**', '**/*.d.ts'],
  drizzle: false,
  workspaces: {
    'apps/web': {
      entry: ['src/db/schema.ts', 'src/scripts/**/*.ts'],
      project: ['src/**/*.{ts,tsx}'],
      ignore: [
        '.next/**',
        'drizzle/**',
        '**/*.d.ts',
        'next-env.d.ts',
        'drizzle.config.ts',
        'knip.config.ts',
      ],
      ignoreBinaries: ['email'],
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
      ignore: ['src/styles/globals.css', 'tsup.config.ts'],
    },
    'packages/workflow-editor': {
      project: ['src/**/*.{ts,tsx}'],
      ignoreDependencies: ['@ai-sdk/react', '@monaco-editor/react', 'ai', 'monaco-editor'],
      ignoreUnresolved: [/^\.\/\*\*\/\*\.\{ts,tsx\}$/],
      ignore: [
        'codegen.ts',
        'src/inngest-graphql/graphql.ts',
        'src/inngest-graphql/queries.graphql.ts',
        'tsup.config.ts',
      ],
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
