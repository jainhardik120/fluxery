import { gql } from 'graphql-request';

export const GetRunsDocument = gql`
  query GetRuns(
    $appIDs: [UUID!]
    $startTime: Time!
    $status: [FunctionRunStatus!]
    $timeField: RunsV2OrderByField!
    $functionRunCursor: String = null
    $celQuery: String = null
    $preview: Boolean = false
  ) {
    runs(
      filter: {
        appIDs: $appIDs
        from: $startTime
        status: $status
        timeField: $timeField
        query: $celQuery
      }
      orderBy: [{ field: $timeField, direction: DESC }]
      after: $functionRunCursor
      preview: $preview
    ) {
      edges {
        node {
          app {
            externalID
            name
          }
          cronSchedule
          eventName
          function {
            name
            slug
          }
          id
          isBatch
          queuedAt
          endedAt
          startedAt
          status
          hasAI
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
    }
  }
`;
