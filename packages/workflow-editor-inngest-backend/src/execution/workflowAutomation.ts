import {
  createNodeRuntime,
  safeParseSchema,
  validateWorkflow,
  type WorkflowLogger,
  type DependencyInfo,
  type Edge,
  type ExecutionResult,
  type Node,
  type NodeFunctions,
  type NodeHandlerRegistry,
  type NodeRuntime,
  type NodeSchemas,
  type RuntimeNodeFunctionRegistry,
  type WorkflowData,
  type WorkflowId,
  type JsonSerializable,
} from '@hardik-jain/workflow-editor-core';
import {
  buildNodeEventId,
  buildNodeInput,
  isEventHandle,
} from '@hardik-jain/workflow-editor-core/utils';
import { type Context, type EventPayload, type Inngest, NonRetriableError } from 'inngest';

type WorkflowValidationSuccess = {
  result: Partial<Record<string, DependencyInfo[]>>;
  valid: true;
};

type WorkflowValidationFailure = {
  errors: string[];
  valid: false;
};

type WorkflowValidationResult = WorkflowValidationSuccess | WorkflowValidationFailure;
type GetWorkflowData = (id: WorkflowId) => Promise<{ workflowChart: WorkflowData | null }>;
type WorkflowAutomationEventData<
  FContext extends JsonSerializable,
  HContext extends JsonSerializable,
> = {
  workflowId: WorkflowId;
} & FContext &
  HContext;
type WorkflowAutomationContext<TClient extends Inngest.Any = Inngest.Any> = Context<
  TClient,
  {
    logger: WorkflowLogger;
  }
>;
const isWorkflowAutomationEventData = <
  FContext extends JsonSerializable,
  HContext extends JsonSerializable,
>(
  value: EventPayload['data'],
): value is WorkflowAutomationEventData<FContext, HContext> => {
  return (
    typeof value === 'object' &&
    value !== null &&
    'workflowId' in value &&
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    typeof value.workflowId === 'string'
  );
};

const encodeEventName = (eventName: string) => {
  return Buffer.from(eventName, 'utf-8').toString('base64');
};
type ExecutionContext = {
  workflowId: WorkflowId;
  runId: string;
  eventId: string;
  invokeTimestamp: Date;
};

const generateEventName = (context: ExecutionContext, ...parts: string[]) => {
  const base = `${context.eventId}-${context.workflowId}-${parts.join('-')}`;
  return encodeEventName(base);
};

const fetchWorkflow = async (workflowId: WorkflowId, getWorkflowData: GetWorkflowData) => {
  try {
    const { workflowChart } = await getWorkflowData(workflowId);
    if (workflowChart === null) {
      throw new Error('Workflow data is null');
    }
    return workflowChart;
  } catch (error) {
    throw new NonRetriableError(
      `Failed to fetch workflow data for workflow ID ${workflowId}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

const runWorkflowValidation = <
  S extends NodeSchemas,
  FContext extends JsonSerializable,
  HContext extends JsonSerializable,
>(
  workflowChart: WorkflowData,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S, FContext & ExecutionContext>,
  nodeHandlers?: NodeHandlerRegistry<HContext & ExecutionContext>,
): WorkflowValidationResult => {
  const asyncNodeTypes = new Set<string>();
  for (const nodeType of Object.keys(nodeSchemas)) {
    const nodeFn = nodeFunctions[nodeType];
    const fnCtorName =
      nodeFn === undefined
        ? undefined
        : (nodeFn as unknown as { constructor: { name: string } }).constructor.name;
    const isAsync = fnCtorName === 'AsyncFunction';
    if (isAsync) {
      asyncNodeTypes.add(nodeType);
    }
  }
  for (const nodeType of Object.keys(nodeHandlers ?? {})) {
    const handler = nodeHandlers?.[nodeType];
    if (handler === undefined) {
      continue;
    }
    const executeCtorName = (handler.execute as unknown as { constructor: { name: string } })
      .constructor.name;
    const isAsync = executeCtorName === 'AsyncFunction';
    if (isAsync) {
      asyncNodeTypes.add(nodeType);
    }
  }
  const validationResult = validateWorkflow(
    workflowChart.nodes,
    workflowChart.edges,
    nodeSchemas,
    asyncNodeTypes,
    nodeHandlers,
  );
  if (validationResult.valid) {
    return { result: validationResult.dependencyMap, valid: true };
  }
  return { errors: validationResult.errors, valid: false };
};

const checkDependencyFailure = (
  dep: DependencyInfo,
  resultMap: Map<string, ExecutionResult>,
): boolean => {
  const isEvent = isEventHandle(dep.sourceHandle);
  let resultId = dep.sourceNodeId;
  let sourceKey = dep.sourceHandle;
  if (isEvent.isEvent) {
    resultId = buildNodeEventId(dep.sourceNodeId, isEvent.eventName);
    sourceKey = isEvent.eventHandle;
  }
  const depStatus = resultMap.get(resultId);

  if (depStatus === undefined || depStatus.success === false) {
    return true;
  }

  if (dep.conditional !== undefined) {
    const conditionalResult = (depStatus.data as Partial<Record<string, unknown>>)[sourceKey];
    if (conditionalResult !== dep.conditional) {
      return true;
    }
  }

  return false;
};

const setFailureResult = (
  resultMap: Map<string, ExecutionResult>,
  id: string,
  error: string,
): void => {
  resultMap.set(id, { id, success: false, error });
};

const DEPENDENCY_FAILURE_REASON = 'Dependency failure';

const buildWaitStepId = (
  context: ExecutionContext,
  sourceNodeId: string,
  targetNodeId: string,
  suffix?: string,
) => {
  const base = `wait-for-${context.eventId}-${context.workflowId}-${sourceNodeId}-dep-${targetNodeId}`;
  if (suffix !== undefined && suffix !== '') {
    return `${base}-${suffix}`;
  }
  return base;
};

const processEventDependencyData = <Context extends ExecutionContext>(
  eventData: EventPayload | null,
  dep: DependencyInfo,
  eventName: string,
  nodeRuntime: NodeRuntime<Context>,
  resultMap: Map<string, ExecutionResult>,
): void => {
  const nodeEventId = buildNodeEventId(dep.sourceNodeId, eventName);

  if (eventData === null) {
    setFailureResult(
      resultMap,
      nodeEventId,
      `Timeout waiting for event ${eventName} from node ${dep.sourceNodeId}`,
    );
    return;
  }

  const sourceNodeSchema = nodeRuntime.resolveNodeSchemaSourceById(dep.sourceNodeId);
  if (sourceNodeSchema === undefined) {
    setFailureResult(
      resultMap,
      nodeEventId,
      `Source node schema not found for node ${dep.sourceNodeId}`,
    );
    return;
  }

  const eventSchema = sourceNodeSchema.events?.[eventName]?.data;
  if (eventSchema === undefined) {
    setFailureResult(
      resultMap,
      nodeEventId,
      `Event schema not found for event ${eventName} from node ${dep.sourceNodeId}`,
    );
    return;
  }

  const parsedData = safeParseSchema(eventSchema, eventData.data);
  if (parsedData.success) {
    resultMap.set(nodeEventId, { id: nodeEventId, success: true, data: parsedData.data });
  } else {
    setFailureResult(
      resultMap,
      nodeEventId,
      `Invalid event data for event ${eventName} from node ${dep.sourceNodeId}: ${parsedData.error}`,
    );
  }
};

const executeNode = async <Context extends ExecutionContext>(
  node: Node,
  dependencies: DependencyInfo[],
  resultMap: Map<string, ExecutionResult>,
  context: Context,
  nodeRuntime: NodeRuntime<Context>,
  logger: WorkflowLogger,
): Promise<ExecutionResult> => {
  const nodeId = node.id;
  const nodeType = node.type;
  if (nodeType === undefined) {
    throw new NonRetriableError(`Node type is undefined for node ${nodeId}`);
  }
  const nodeHandler = nodeRuntime.getNodeHandler(nodeType);
  if (nodeHandler === undefined) {
    throw new NonRetriableError(`Node handler not found for node type ${nodeType}`);
  }
  const nodeSchema = nodeRuntime.resolveNodeSchemaSource(node);
  if (nodeSchema === undefined) {
    throw new NonRetriableError(`Node schema not found for node type ${nodeType}`);
  }

  const input = buildNodeInput(node, dependencies, resultMap);
  const eventMap = Object.fromEntries(
    Object.keys(nodeSchema.events ?? {}).map((event) => {
      return [event, generateEventName(context, nodeId, event)];
    }),
  );
  logger.info(`Executing node ${nodeId} (${nodeType}) with input:`, input);
  const output = await nodeHandler.execute({
    node,
    input,
    context,
    events: eventMap,
    logger,
  });
  logger.info(`Node ${nodeId} completed successfully with output:`, output);
  return {
    id: nodeId,
    success: true,
    data: output,
  };
};

export const automation = async <
  S extends NodeSchemas,
  FContext extends JsonSerializable,
  HContext extends JsonSerializable,
>(
  { event, step, runId, logger }: WorkflowAutomationContext,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S, FContext & ExecutionContext>,
  getWorkflowData: GetWorkflowData,
  options?: {
    nodeHandlers?: NodeHandlerRegistry<HContext & ExecutionContext>;
  },
) => {
  const eventId = event.id;
  if (eventId === undefined) {
    throw new NonRetriableError('Event ID is undefined');
  }
  if (!isWorkflowAutomationEventData<FContext, HContext>(event.data)) {
    throw new NonRetriableError('Event data is missing workflowId');
  }
  const executionTimestamp = event.ts !== undefined ? new Date(event.ts) : new Date();
  const contextData = {
    ...event.data,
    runId,
    eventId,
    invokeTimestamp: executionTimestamp,
  };
  const { workflowId } = contextData;
  const workflowChart = await step.run('get-workflow', () =>
    fetchWorkflow(workflowId, getWorkflowData),
  );
  const nodeRuntime = createNodeRuntime<HContext & FContext & ExecutionContext>({
    nodes: workflowChart.nodes as Node[],
    edges: workflowChart.edges as Edge[],
    nodeSchemas,
    nodeFunctions: nodeFunctions as unknown as RuntimeNodeFunctionRegistry<
      HContext & FContext & ExecutionContext
    >,
    nodeHandlers: options?.nodeHandlers,
  });
  const workflowValidationResult = await step.run('validate-workflow', () =>
    runWorkflowValidation(
      workflowChart as WorkflowData,
      nodeSchemas,
      nodeFunctions,
      options?.nodeHandlers,
    ),
  );
  if (!workflowValidationResult.valid) {
    throw new NonRetriableError(
      `Workflow validation failed: ${workflowValidationResult.errors.join(', ')}`,
    );
  }

  const dependencyMap = workflowValidationResult.result;
  const resultMap = new Map<string, ExecutionResult>();
  const nodes = workflowChart.nodes as Node[];
  const edges = workflowChart.edges as Edge[];

  const getDependencyModeForNode = (node: Node) => {
    const handler = nodeRuntime.getNodeHandler(node.type);
    if (handler === undefined) {
      return 'all';
    }
    return handler.getDependencyMode({
      node,
      nodes,
      edges,
      nodeSchemas,
      resolveNodeSchema: nodeRuntime.resolveNodeSchemaById,
      resolveNodeSchemaSource: nodeRuntime.resolveNodeSchemaSourceById,
    });
  };

  type AnyDependencyWaitResult =
    | { kind: 'source'; sourceNodeId: string; eventData: EventPayload | null }
    | { kind: 'merge'; sourceNodeId: string };

  const waitForAnyDependency = async (node: Node, dependencies: DependencyInfo[]) => {
    const dependencyGroups = new Map<string, DependencyInfo[]>();
    for (const dep of dependencies) {
      const entries = dependencyGroups.get(dep.sourceNodeId) ?? [];
      entries.push(dep);
      dependencyGroups.set(dep.sourceNodeId, entries);
    }

    const sourceNodeIds = Array.from(dependencyGroups.keys());
    if (sourceNodeIds.length === 0) {
      return null;
    }

    const mergeEventName = generateEventName(contextData, node.id, 'merge-any');
    const waiters = new Map<string, Promise<AnyDependencyWaitResult>>();

    for (const sourceNodeId of sourceNodeIds) {
      const waitForSource = step
        .waitForEvent(buildWaitStepId(contextData, sourceNodeId, node.id, 'completion'), {
          event: generateEventName(contextData, sourceNodeId),
          timeout: '1y',
        })
        .then((eventData) => ({
          kind: 'source' as const,
          sourceNodeId,
          eventData,
        }));
      const waitForMerge = step
        .waitForEvent(buildWaitStepId(contextData, sourceNodeId, node.id, 'merge'), {
          event: mergeEventName,
          timeout: '1y',
        })
        .then(() => ({
          kind: 'merge' as const,
          sourceNodeId,
        }));

      waiters.set(sourceNodeId, Promise.race([waitForSource, waitForMerge]));
    }

    const pendingSources = new Set(sourceNodeIds);
    while (pendingSources.size > 0) {
      const pendingWaiters = Array.from(pendingSources)
        .map((sourceNodeId) => waiters.get(sourceNodeId))
        .filter((waiter): waiter is Promise<AnyDependencyWaitResult> => waiter !== undefined);
      if (pendingWaiters.length === 0) {
        break;
      }
      const next = await Promise.race(pendingWaiters);
      pendingSources.delete(next.sourceNodeId);

      if (next.kind === 'merge') {
        return null;
      }

      if (next.eventData === null) {
        continue;
      }

      const depsForSource = dependencyGroups.get(next.sourceNodeId) ?? [];
      const eventDeps = depsForSource.flatMap((dep) => {
        const event = isEventHandle(dep.sourceHandle);
        return event.isEvent ? [{ dep, eventName: event.eventName }] : [];
      });

      await Promise.all(
        eventDeps.map(({ dep, eventName }) =>
          step
            .waitForEvent(
              buildWaitStepId(contextData, dep.sourceNodeId, node.id, `event-${eventName}`),
              {
                event: generateEventName(contextData, dep.sourceNodeId, eventName),
                timeout: '1y',
              },
            )
            .then((eventData) => {
              processEventDependencyData(eventData, dep, eventName, nodeRuntime, resultMap);
              return eventData;
            }),
        ),
      );

      const hasDependencyFailure = depsForSource.some((dep) =>
        checkDependencyFailure(dep, resultMap),
      );
      if (!hasDependencyFailure) {
        await step.sendEvent(`emit-merge-${eventId}-${workflowId}-${node.id}`, {
          name: mergeEventName,
          data: { sourceNodeId: next.sourceNodeId },
        });
        return next.sourceNodeId;
      }
    }

    return null;
  };

  await Promise.all(
    nodes.map(async (node) => {
      const nodeId = node.id;
      const dependencies = dependencyMap[nodeId] ?? [];
      const dependencyMode = getDependencyModeForNode(node);
      let executionDependencies = dependencies;

      if (dependencies.length > 0) {
        if (dependencyMode === 'any') {
          const winnerSourceId = await waitForAnyDependency(node, dependencies);
          if (winnerSourceId === null) {
            setFailureResult(resultMap, nodeId, DEPENDENCY_FAILURE_REASON);
            await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
              name: generateEventName(contextData, nodeId),
              data: { reason: DEPENDENCY_FAILURE_REASON },
            });
            return;
          }
          executionDependencies = dependencies.filter((dep) => dep.sourceNodeId === winnerSourceId);
        } else {
          await Promise.all(
            dependencies.map((dep) =>
              step.waitForEvent(
                buildWaitStepId(contextData, dep.sourceNodeId, nodeId, 'completion'),
                {
                  event: generateEventName(contextData, dep.sourceNodeId),
                  timeout: '1y',
                },
              ),
            ),
          );

          const eventDeps = dependencies.flatMap((dep) => {
            const event = isEventHandle(dep.sourceHandle);
            return event.isEvent ? [{ dep, eventName: event.eventName }] : [];
          });

          await Promise.all(
            eventDeps.map(({ dep, eventName }) =>
              step
                .waitForEvent(
                  buildWaitStepId(contextData, dep.sourceNodeId, nodeId, `event-${eventName}`),
                  {
                    event: generateEventName(contextData, dep.sourceNodeId, eventName),
                    timeout: '1y',
                  },
                )
                .then((eventData) => {
                  processEventDependencyData(eventData, dep, eventName, nodeRuntime, resultMap);
                  return eventData;
                }),
            ),
          );
          const hasDependencyFailure = dependencies.some((dep) =>
            checkDependencyFailure(dep, resultMap),
          );
          if (hasDependencyFailure) {
            setFailureResult(resultMap, nodeId, DEPENDENCY_FAILURE_REASON);
            await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
              name: generateEventName(contextData, nodeId),
              data: { reason: DEPENDENCY_FAILURE_REASON },
            });
            return;
          }
        }
      }

      try {
        const result = await step.run(`execute-${nodeId}`, () =>
          executeNode(node, executionDependencies, resultMap, contextData, nodeRuntime, logger),
        );
        resultMap.set(nodeId, result);
        await step.sendEvent(`emit-completion-${eventId}-${workflowId}-${nodeId}`, {
          name: generateEventName(contextData, nodeId),
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        setFailureResult(resultMap, nodeId, errorMessage);
        await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
          name: generateEventName(contextData, nodeId),
          data: { reason: errorMessage },
        });
      }
    }),
  );

  return {
    results: Object.fromEntries(resultMap),
  };
};

export type InferContext<T, H, S extends NodeSchemas> = (T extends NodeFunctions<S, infer C>
  ? Omit<C, keyof ExecutionContext> & { workflowId: string }
  : never) &
  (H extends NodeHandlerRegistry<infer HC> ? Omit<HC, keyof ExecutionContext> : never);
