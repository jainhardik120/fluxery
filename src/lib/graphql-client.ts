import { GraphQLClient } from 'graphql-request';

export const inngestGraphQLClient = new GraphQLClient(
  `${process.env.INNGEST_BASE_URL ?? 'http://localhost:8288'}/v0/gql`,
);
