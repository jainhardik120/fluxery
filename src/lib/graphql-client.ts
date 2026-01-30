import { GraphQLClient } from 'graphql-request';

import { env } from './env';

export const inngestGraphQLClient = new GraphQLClient(`${env.INNGEST_BASE_URL}/v0/gql`);
