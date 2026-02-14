import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: `${process.env.INNGEST_BASE_URL ?? 'http://localhost:8288'}/v0/gql`,
  documents: ['src/**/*.graphql.ts'],
  generates: {
    './src/inngest-graphql/graphql.ts': {
      plugins: ['typescript', 'typescript-operations', 'typed-document-node'],
    },
  },
};

export default config;
