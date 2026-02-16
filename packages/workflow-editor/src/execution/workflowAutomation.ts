import {
  type Context,
  type EventPayload,
  type Inngest,
  type Logger,
  NonRetriableError,
} from 'inngest';

import type {
  DependencyInfo,
  Edge,
  ExecutionContext,
  Node,
  ExecutionResult,
  NodeFunctions,
  NodeSchemas,
  WorkflowData,
} from '../types';

import {
  createNodeRuntime,
  safeParseSchema,
  type NodeHandlerRegistry,
  type NodeRuntime,
  type RuntimeNodeFunctionRegistry,
} from '../core/node-runtime';
import { buildNodeEventId, buildNodeInput, isEventHandle } from '../core/utils';
import { validateWorkflow } from '../core/validation/workflow-validator';

type WorkflowValidationSuccess = {
  result: Partial<Record<string, DependencyInfo[]>>;
  valid: true;
};

type WorkflowValidationFailure = {
  errors: string[];
  valid: false;
};

type WorkflowValidationResult = WorkflowValidationSuccess | WorkflowValidationFailure;
type GetWorkflowData = (id: string) => Promise<{ workflowChart: WorkflowData | null }>;

const encodeEventName = (eventName: string) => {
  return Buffer.from(eventName, 'utf-8').toString('base64');
};

const generateEventName = (context: ExecutionContext, ...parts: string[]) => {
  const base = `${context.eventId}-${context.workflowId}-${parts.join('-')}`;
  return encodeEventName(base);
};

const fetchWorkflow = async (workflowId: string, getWorkflowData: GetWorkflowData) => {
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

const runWorkflowValidation = (
  workflowChart: WorkflowData,
  nodeSchemas: NodeSchemas,
  nodeHandlers?: NodeHandlerRegistry,
): WorkflowValidationResult => {
  const validationResult = validateWorkflow(
    workflowChart.nodes,
    workflowChart.edges,
    nodeSchemas,
    undefined,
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

const buildWaitStepId = (context: ExecutionContext, sourceNodeId: string, targetNodeId: string) => {
  return `wait-for-${context.eventId}-${context.workflowId}-${sourceNodeId}-dep-${targetNodeId}`;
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
  logger: Logger,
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

export const automation = async <S extends NodeSchemas, ExContext>(
  {
    event,
    step,
    runId,
    logger,
  }: Context<
    Inngest<{
      id: string;
    }>,
    string,
    {
      logger: Logger;
    }
  >,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S, ExContext & ExecutionContext>,
  getWorkflowData: GetWorkflowData,
  options?: {
    nodeHandlers?: NodeHandlerRegistry<ExContext & ExecutionContext>;
  },
) => {
  const eventId = event.id;
  if (eventId === undefined) {
    throw new NonRetriableError('Event ID is undefined');
  }
  const executionTimestamp = event.ts !== undefined ? new Date(event.ts) : new Date();
  const contextData: ExecutionContext & ExContext = {
    ...(event.data as {
      workflowId: string;
    } & ExContext),
    runId,
    eventId,
    invokeTimestamp: executionTimestamp,
  };
  const { workflowId } = contextData;
  const workflowChart = await step.run('get-workflow', () =>
    fetchWorkflow(workflowId, getWorkflowData),
  );
  const nodeRuntime = createNodeRuntime<ExContext & ExecutionContext>({
    nodes: workflowChart.nodes as Node[],
    edges: workflowChart.edges as Edge[],
    nodeSchemas,
    nodeFunctions: nodeFunctions as unknown as RuntimeNodeFunctionRegistry<
      ExContext & ExecutionContext
    >,
    nodeHandlers: options?.nodeHandlers,
  });
  const workflowValidationResult = await step.run('validate-workflow', () =>
    runWorkflowValidation(workflowChart as WorkflowData, nodeSchemas, options?.nodeHandlers),
  );
  if (!workflowValidationResult.valid) {
    throw new NonRetriableError(
      `Workflow validation failed: ${workflowValidationResult.errors.join(', ')}`,
    );
  }

  const dependencyMap = workflowValidationResult.result;
  const resultMap = new Map<string, ExecutionResult>();
  await Promise.all(
    workflowChart.nodes.map(async (node) => {
      const nodeId = node.id;
      const dependencies = dependencyMap[nodeId] ?? [];
      if (dependencies.length > 0) {
        await Promise.all(
          dependencies.map((dep) =>
            step.waitForEvent(buildWaitStepId(contextData, dep.sourceNodeId, nodeId), {
              event: generateEventName(contextData, dep.sourceNodeId),
              timeout: '1y',
            }),
          ),
        );

        const eventDeps = dependencies.flatMap((dep) => {
          const event = isEventHandle(dep.sourceHandle);
          return event.isEvent ? [{ dep, eventName: event.eventName }] : [];
        });

        await Promise.all(
          eventDeps.map(({ dep, eventName }) =>
            step
              .waitForEvent(buildWaitStepId(contextData, dep.sourceNodeId, nodeId), {
                event: generateEventName(contextData, dep.sourceNodeId, eventName),
                timeout: '1y',
              })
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
          setFailureResult(resultMap, nodeId, 'Dependency failure');
          await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
            name: generateEventName(contextData, nodeId),
            data: { reason: 'Dependency failure' },
          });
          return;
        }
      }
      try {
        const result = await step.run(`execute-${nodeId}`, () =>
          executeNode(node, dependencies, resultMap, contextData, nodeRuntime, logger),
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

export type InferContext<T, S extends NodeSchemas> =
  T extends NodeFunctions<S, infer C>
    ? Omit<C, keyof ExecutionContext> & { workflowId: string }
    : never;
