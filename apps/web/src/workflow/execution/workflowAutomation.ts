import { NonRetriableError } from 'inngest';

import { db } from '@/db';
import { env } from '@/lib/env';
import logger from '@/lib/logger';
import { createCaller, type TrpcCaller } from '@/server/routers';

import { inngest } from './client';
import { getWorkflowData } from './helpers';
import { nodes } from './nodes';

import type { NodeType } from '../nodes/node-types';
import type { DependencyInfo, Node, NodeExecutionResult, WorkflowData } from '../types';

import { buildNodeInput } from '../core/utils';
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

const createTrpcHeaders = (workflowId: string): Headers => {
  const headers = new Headers();
  headers.set('x-trpc-source', 'inngest');
  headers.set('x-trpc-id', workflowId);
  return headers;
};

const fetchWorkflow = async (workflowId: string) => {
  const { workflowChart } = await getWorkflowData(workflowId, db);
  if (workflowChart === null) {
    throw new Error('Workflow data is null');
  }
  return workflowChart;
};

const runWorkflowValidation = (workflowChart: WorkflowData): WorkflowValidationResult => {
  const validationResult = validateWorkflow(workflowChart.nodes, workflowChart.edges);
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

const executeNode = async (
  node: Node,
  dependencies: DependencyInfo[],
  resultMap: Map<string, NodeExecutionResult>,
  trpcCaller: TrpcCaller,
): Promise<NodeExecutionResult> => {
  const nodeId = node.id;
  const nodetype = node.type as NodeType;
  const nodeDefinition = nodes[nodetype];
  const input = buildNodeInput(node, dependencies, resultMap);
  const validateInput = nodeDefinition.input.safeParse(input);
  if (!validateInput.success) {
    throw new NonRetriableError(`Invalid input for node ${nodeId}: ${validateInput.error.message}`);
  }
  logger.info(`Executing node ${nodeId} (${nodetype}) with input:`, input);
  const output = await nodeDefinition.fn(validateInput.data, trpcCaller);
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
): NodeExecutionResult => {
  logger.error(`Node ${nodeId} skipped due to failed dependency ${failedDepId}`);
  return {
    nodeId,
    success: false,
    error: 'Conditional dependency failed',
  };
};

const workflowAutomation = inngest.createFunction(
  { id: `trigger-workflow${env.NODE_ENV === 'development' ? '-dev' : ''}`, retries: 2 },
  { event: `workflow-automation${env.NODE_ENV === 'development' ? '-dev' : ''}` },
  async ({ event, step }) => {
    const eventId = event.id;
    if (eventId === undefined) {
      throw new NonRetriableError('Event ID is undefined');
    }
    const { workflowId } = event.data as {
      workflowId: string;
    };
    const headers = createTrpcHeaders(workflowId);
    const trpcCaller = createCaller({ db: db, headers: headers });

    const workflowChart = await step.run('get-workflow', () => fetchWorkflow(workflowId));

    const workflowValidationResult = await step.run('validate-workflow', () =>
      runWorkflowValidation(workflowChart as WorkflowData),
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
                  event: `${eventId}-${workflowId}-${dep.sourceNodeId}`,
                  timeout: '1y',
                },
              ),
            ),
          );
          for (const dep of dependencies) {
            if (checkDependencyFailure(dep, resultMap)) {
              resultMap.set(nodeId, createDependencyFailureResult(nodeId, dep.sourceNodeId));
              await step.sendEvent(`emit-failure-${eventId}-${workflowId}-${nodeId}`, {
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
            executeNode(node, dependencies, resultMap, trpcCaller),
          );
          resultMap.set(nodeId, result);
          await step.sendEvent(`emit-completion-${eventId}-${workflowId}-${nodeId}`, {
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
  },
);

export default workflowAutomation;
