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

export const GetRunDocument = gql`
  fragment TraceDetails on RunTraceSpan {
    name
    status
    attempts
    queuedAt
    startedAt
    endedAt
    isRoot
    isUserland
    userlandSpan {
      spanName
      spanKind
      serviceName
      scopeName
      scopeVersion
      spanAttrs
      resourceAttrs
    }
    outputID
    debugRunID
    debugSessionID
    spanID
    stepID
    stepOp
    stepType
    stepInfo {
      __typename
      ... on InvokeStepInfo {
        triggeringEventID
        functionID
        timeout
        returnEventID
        runID
        timedOut
      }
      ... on SleepStepInfo {
        sleepUntil
      }
      ... on WaitForEventStepInfo {
        eventName
        expression
        timeout
        foundEventID
        timedOut
      }
      ... on RunStepInfo {
        type
      }
      ... on WaitForSignalStepInfo {
        signal
        timeout
        timedOut
      }
    }
  }

  query GetRun($runID: String!, $preview: Boolean) {
    run(runID: $runID) {
      function {
        app {
          name
        }
        id
        name
        slug
      }
      status
      trace(preview: $preview) {
        ...TraceDetails
        childrenSpans {
          ...TraceDetails
          childrenSpans {
            ...TraceDetails
            childrenSpans {
              ...TraceDetails
              childrenSpans {
                ...TraceDetails
              }
            }
          }
        }
      }
      hasAI
    }
  }
`;

export const GetTraceResultDocument = gql`
  query GetTraceResult($traceID: String!) {
    runTraceSpanOutputByID(outputID: $traceID) {
      input
      data
      error {
        message
        name
        stack
        cause
      }
    }
  }
`;

export const GetEventV2PayloadDocument = gql`
  query GetEventV2Payload($eventID: ULID!) {
    eventV2(id: $eventID) {
      raw
    }
  }
`;
