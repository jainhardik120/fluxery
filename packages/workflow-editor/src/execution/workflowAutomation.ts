import { buildNodeInput, isEventHandle } from '@workflow-editor/core/utils';
import { validateWorkflow } from '@workflow-editor/core/validation/workflow-validator';
import { NonRetriableError, type Inngest } from 'inngest';

import { nodes } from './nodes';

import type {
  DependencyInfo,
  ExecutionContext,
  Node,
  ExecutionResult,
  NodeFunctions,
  NodeSchemas,
  WorkflowData,
} from '../types';
import type { createStepTools } from 'node_modules/inngest/components/InngestStepTools';
import type winston from 'winston';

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

const buildNodeEventId = (nodeId: string, eventName: string) => {
  return `${nodeId}###${eventName}`;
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
): WorkflowValidationResult => {
  const validationResult = validateWorkflow(workflowChart.nodes, workflowChart.edges, nodeSchemas);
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

const executeNode = async <S extends NodeSchemas, Context extends ExecutionContext>(
  node: Node,
  dependencies: DependencyInfo[],
  resultMap: Map<string, ExecutionResult>,
  context: Context,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S, Context>,
  logger: winston.Logger,
): Promise<ExecutionResult> => {
  const nodeId = node.id;
  const nodetype = node.type;
  if (nodetype === undefined) {
    throw new NonRetriableError(`Node type is undefined for node ${nodeId}`);
  }
  const nnodes = nodes(nodeSchemas, nodeFunctions);
  const nodeDefinition = nnodes[nodetype];
  if (nodeDefinition === undefined) {
    throw new NonRetriableError(`Node definition not found for node type ${nodetype}`);
  }
  const input = buildNodeInput(node, dependencies, resultMap);
  const validateInput = nodeDefinition.input.safeParse(input);
  if (!validateInput.success) {
    throw new NonRetriableError(`Invalid input for node ${nodeId}: ${validateInput.error.message}`);
  }
  const eventMap = Object.fromEntries(
    Object.keys(nodeDefinition.events ?? {}).map((event) => {
      return [event, generateEventName(context, nodeId, event)];
    }),
  );
  logger.info(`Executing node ${nodeId} (${nodetype}) with input:`, input);
  const output = await nodeDefinition.fn(validateInput.data, context, eventMap);
  logger.info(`Node ${nodeId} completed successfully with output:`, output);
  return {
    id: nodeId,
    success: true,
    data: output,
  };
};

export const automation = async <TClient extends Inngest.Any, S extends NodeSchemas, Context>(
  event: {
    id?: string | undefined;
    data?: unknown;
  },
  step: ReturnType<typeof createStepTools<TClient>>,
  runId: string,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S, Context & ExecutionContext>,
  logger: winston.Logger,
  getWorkflowData: GetWorkflowData,
) => {
  const eventId = event.id;
  if (eventId === undefined) {
    throw new NonRetriableError('Event ID is undefined');
  }
  const contextData: ExecutionContext & Context = {
    ...(event.data as {
      workflowId: string;
    } & Context),
    runId,
    eventId,
  };
  const { workflowId } = contextData;
  const workflowChart = await step.run('get-workflow', () =>
    fetchWorkflow(workflowId, getWorkflowData),
  );
  const workflowValidationResult = await step.run('validate-workflow', () =>
    runWorkflowValidation(workflowChart as WorkflowData, nodeSchemas),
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
            step.waitForEvent(
              `wait-for-${eventId}-${workflowId}-${dep.sourceNodeId}-dep-${nodeId}`,
              {
                // @ts-ignore Don't know why ts is complaining here
                event: generateEventName(contextData, dep.sourceNodeId),
                timeout: '1y',
              },
            ),
          ),
        );
        await Promise.all(
          dependencies.map((dep) => {
            const isEvent = isEventHandle(dep.sourceHandle);
            if (isEvent.isEvent) {
              return step
                .waitForEvent(
                  `wait-for-${eventId}-${workflowId}-${dep.sourceNodeId}-dep-${nodeId}`,
                  {
                    // @ts-ignore Don't know why ts is complaining here
                    event: generateEventName(contextData, dep.sourceNodeId, isEvent.eventName),
                    timeout: '1y',
                  },
                )
                .then((eventData) => {
                  const data = eventData as { ts: number; data: unknown; id: string } | null;
                  const nodeEventId = buildNodeEventId(dep.sourceNodeId, isEvent.eventName);
                  if (data === null) {
                    resultMap.set(nodeEventId, {
                      id: nodeEventId,
                      success: false,
                      error: `Timeout waiting for event ${isEvent.eventName} from node ${dep.sourceNodeId}`,
                    });
                  } else {
                    const sourceNodeType = workflowChart.nodes.find(
                      (n) => n.id === dep.sourceNodeId,
                    )?.type;
                    if (sourceNodeType === undefined) {
                      resultMap.set(nodeEventId, {
                        id: nodeEventId,
                        success: false,
                        error: `Source node type not found for node ${dep.sourceNodeId}`,
                      });
                      return eventData;
                    }
                    const parsedData = nodeSchemas[sourceNodeType]?.events?.[
                      isEvent.eventName
                    ]?.data.safeParse(data.data);
                    if (parsedData?.success === true) {
                      resultMap.set(nodeEventId, {
                        id: nodeEventId,
                        success: true,
                        data: parsedData.data,
                      });
                    } else {
                      resultMap.set(nodeEventId, {
                        id: nodeEventId,
                        success: false,
                        error: `Invalid event data for event ${isEvent.eventName} from node ${dep.sourceNodeId}: ${parsedData?.error.message}`,
                      });
                    }
                  }
                  return eventData;
                });
            }
          }),
        );
        for (const dep of dependencies) {
          if (checkDependencyFailure(dep, resultMap)) {
            resultMap.set(nodeId, {
              id: nodeId,
              success: false,
              error: 'Conditional dependency failed',
            });
            await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
              // @ts-ignore Don't know why ts is complaining here
              name: generateEventName(contextData, nodeId),
              data: {
                reason: 'Dependency failure',
              },
            });
            return;
          }
        }
      }
      try {
        const result = await step.run(`execute-${nodeId}`, () =>
          executeNode(
            node,
            dependencies,
            resultMap,
            contextData,
            nodeSchemas,
            nodeFunctions,
            logger,
          ),
        );
        resultMap.set(nodeId, result);
        await step.sendEvent(`emit-completion-${eventId}-${workflowId}-${nodeId}`, {
          // @ts-ignore Don't know why ts is complaining here
          name: generateEventName(contextData, nodeId),
        });
      } catch (error) {
        const result: ExecutionResult = {
          id: nodeId,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
        resultMap.set(nodeId, result);
        await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
          // @ts-ignore Don't know why ts is complaining here
          name: generateEventName(contextData, nodeId),
          data: {
            reason: result.error,
          },
        });
      }
    }),
  );

  return {
    results: Object.fromEntries(resultMap),
  };
};

export const defineNodeFunctions = <S extends NodeSchemas, Context = object>(
  fnMap: NodeFunctions<S, Context & ExecutionContext>,
) => fnMap;

export type InferContext<T, S extends NodeSchemas> =
  T extends NodeFunctions<S, infer C>
    ? Omit<C, keyof ExecutionContext> & { workflowId: string }
    : never;
