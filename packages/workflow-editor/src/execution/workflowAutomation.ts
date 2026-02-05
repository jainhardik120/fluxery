import { buildNodeInput } from '@workflow-editor/core/utils';
import { validateWorkflow } from '@workflow-editor/core/validation/workflow-validator';
import { NonRetriableError, type Inngest } from 'inngest';

import { nodes } from './nodes';

import type {
  DependencyInfo,
  Node,
  NodeExecutionResult,
  NodeFunctions,
  NodeSchemas,
  WorkflowData,
} from '../types';
import type { createStepTools } from 'node_modules/inngest/components/InngestStepTools';
import type winston from 'winston';
import type { z } from 'zod';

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

const fetchWorkflow = async (workflowId: string, getWorkflowData: GetWorkflowData) => {
  const { workflowChart } = await getWorkflowData(workflowId);
  if (workflowChart === null) {
    throw new Error('Workflow data is null');
  }
  return workflowChart;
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
  resultMap: Map<string, NodeExecutionResult>,
): boolean => {
  const depStatus = resultMap.get(dep.sourceNodeId);

  if (depStatus === undefined || depStatus.success === false) {
    return true;
  }

  if (dep.conditional !== undefined) {
    const conditionalResult = (depStatus.data as Partial<Record<string, unknown>>)[
      dep.sourceHandle
    ];
    if (conditionalResult !== dep.conditional) {
      return true;
    }
  }

  return false;
};

const executeNode = async <S extends NodeSchemas>(
  node: Node,
  dependencies: DependencyInfo[],
  resultMap: Map<string, NodeExecutionResult>,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S>,
  logger: winston.Logger,
): Promise<NodeExecutionResult> => {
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
  logger.info(`Executing node ${nodeId} (${nodetype}) with input:`, input);
  const output = await nodeDefinition.fn(validateInput.data);
  logger.info(`Node ${nodeId} completed successfully with output:`, output);
  return {
    nodeId,
    success: true,
    data: output,
  };
};

const createDependencyFailureResult = (
  nodeId: string,
  failedDepId: string,
  logger: winston.Logger,
): NodeExecutionResult => {
  logger.error(`Node ${nodeId} skipped due to failed dependency ${failedDepId}`);
  return {
    nodeId,
    success: false,
    error: 'Conditional dependency failed',
  };
};

export const automation = async <TClient extends Inngest.Any, S extends NodeSchemas>(
  event: {
    id?: string | undefined;
    data?: unknown;
  },
  step: ReturnType<typeof createStepTools<TClient>>,
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S>,
  logger: winston.Logger,
  getWorkflowData: GetWorkflowData,
) => {
  const eventId = event.id;
  if (eventId === undefined) {
    throw new NonRetriableError('Event ID is undefined');
  }
  const { workflowId } = event.data as {
    workflowId: string;
  };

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
  const resultMap = new Map<string, NodeExecutionResult>();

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
                event: `${eventId}-${workflowId}-${dep.sourceNodeId}`,
                timeout: '1y',
              },
            ),
          ),
        );
        for (const dep of dependencies) {
          if (checkDependencyFailure(dep, resultMap)) {
            resultMap.set(nodeId, createDependencyFailureResult(nodeId, dep.sourceNodeId, logger));
            await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
              // @ts-ignore Don't know why ts is complaining here
              name: `${eventId}-${workflowId}-${nodeId}`,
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
          executeNode(node, dependencies, resultMap, nodeSchemas, nodeFunctions, logger),
        );
        resultMap.set(nodeId, result);
        await step.sendEvent(`emit-completion-${eventId}-${workflowId}-${nodeId}`, {
          // @ts-ignore Don't know why ts is complaining here
          name: `${eventId}-${workflowId}-${nodeId}`,
        });
      } catch (error) {
        logger.error(`Node ${nodeId} execution failed:`, error);
        const result: NodeExecutionResult = {
          nodeId,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
        resultMap.set(nodeId, result);
        await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
          // @ts-ignore Don't know why ts is complaining here
          name: `${eventId}-${workflowId}-${nodeId}`,
          data: {
            reason: result.error,
          },
        });
      }
    }),
  );

  return {
    success: true,
    results: Object.fromEntries(resultMap),
  };
};

export const defineNodeFunctions = <S extends NodeSchemas>(fnMap: {
  [K in keyof S]: (
    input: z.infer<S[K]['input']>,
  ) => Promise<z.infer<S[K]['output']>> | z.infer<S[K]['output']>;
}) => fnMap;
