import { db } from '@/db';
import { env } from '@/lib/env';
import logger from '@/lib/logger';
import { createCaller } from '@/server/routers';

import { inngest } from './client';
import { getWorkflowData } from './helpers';
import { nodes } from './nodes';

import type { NodeType } from '../nodes/node-types';
import type { DependencyInfo, NodeExecutionResult } from '../types';

import { buildNodeInput } from '../core/utils';
import { validateWorkflow } from '../core/validation/workflow-validator';

const workflowAutomation = inngest.createFunction(
  { id: 'trigger-workflow', retries: 3 },
  { event: `workflow-automation${env.NODE_ENV === 'development' ? '-dev' : ''}` },
  async ({ event, step }) => {
    const eventId = event.id;
    if (eventId === undefined) {
      return { success: false, errors: ['Event ID is undefined'] };
    }
    const { workflowId, workflowRunId } = event.data as {
      workflowId: string;
      workflowRunId: string;
    };
    const headers = new Headers();
    headers.set('x-trpc-source', 'inngest');
    headers.set('x-trpc-id', workflowRunId);
    const trpcCaller = createCaller({ db: db, headers: headers });
    const workflowResult = await step.run('get-workflow', async () => {
      const { workflowChart } = await getWorkflowData(workflowId, db);
      if (workflowChart === null) {
        return { success: false, errors: ['Workflow not found'], result: null };
      }
      return { success: true, result: { workflowChart }, errors: [] };
    });
    if (
      !workflowResult.success ||
      workflowResult.errors.length > 0 ||
      workflowResult.result === null
    ) {
      return { success: false, errors: workflowResult.errors };
    }
    const { workflowChart } = workflowResult.result;
    const workflowValidationResult = await step.run(
      'validate-workflow',
      ():
        | {
            result: Partial<Record<string, DependencyInfo[]>>;
            valid: true;
          }
        | {
            errors: string[];
            valid: false;
          } => {
        const validationResult = validateWorkflow(
          workflowChart.nodes as never[],
          workflowChart.edges as never[],
        );
        if (validationResult.valid) {
          return { result: validationResult.dependencyMap, valid: true };
        }
        return { errors: validationResult.errors, valid: false };
      },
    );
    if (!workflowValidationResult.valid) {
      return { success: false, errors: workflowValidationResult.errors };
    }
    const dependencyMap = workflowValidationResult.result;
    const resultMap = new Map<string, NodeExecutionResult>();
    const nodeExecutionPromises = workflowChart.nodes.map(async (node) => {
      const nodeId = node.id;
      const nodetype = node.type as NodeType;
      const dependencies = dependencyMap[nodeId] ?? [];
      if (dependencies.length > 0) {
        await Promise.all(
          dependencies.map((dep) =>
            step.waitForEvent(
              `wait-for-${eventId}-${workflowId}-${nodeId}-dep-${dep.sourceNodeId}`,
              {
                event: `${eventId}-${workflowId}-${dep.sourceNodeId}`,
                timeout: '10m',
              },
            ),
          ),
        );
        for (const dep of dependencies) {
          const depStatus = resultMap.get(dep.sourceNodeId);
          let depFailure = false;
          if (depStatus === undefined || depStatus.success === false) {
            depFailure = true;
          } else if (dep.conditional !== undefined) {
            const conditionalResult = (depStatus.data as Partial<Record<string, unknown>>)[
              dep.sourceHandle
            ];
            if (conditionalResult !== dep.conditional) {
              depFailure = true;
            }
          }
          if (depFailure) {
            resultMap.set(nodeId, {
              nodeId,
              success: false,
              error: 'Conditional dependency failed',
              startedAt: 0,
              finishedAt: 0,
            });
            await step.sendEvent(`emit-failure-${nodeId}`, {
              name: `${eventId}-${workflowId}-${nodeId}`,
            });
            logger.error(`Node ${nodeId} skipped due to failed dependency ${dep.sourceNodeId}`);
            return;
          }
        }
      }
      const result = await step.run(`execute-${nodeId}`, async (): Promise<NodeExecutionResult> => {
        const startedAt = Date.now();
        try {
          const nodeDefinition = nodes[nodetype];
          const input = buildNodeInput(node, dependencies, resultMap);
          const validateInput = nodeDefinition.input.safeParse(input);
          if (!validateInput.success) {
            throw new Error(`Invalid input for node ${nodeId}: ${validateInput.error.message}`);
          }
          logger.info(`Executing node ${nodeId} (${nodetype}) with input:`, input);
          const output = await nodeDefinition.fn(validateInput.data, trpcCaller);
          logger.info(`Node ${nodeId} completed successfully with output:`, output);
          const finishedAt = Date.now();
          return {
            nodeId,
            success: true,
            data: output,
            startedAt,
            finishedAt,
          };
        } catch (error) {
          logger.error(`Node ${nodeId} execution failed:`, error);
          const finishedAt = Date.now();
          return {
            nodeId,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            startedAt,
            finishedAt,
          };
        }
      });
      resultMap.set(nodeId, result);
      await step.sendEvent(`emit-completion-${nodeId}`, {
        name: `${eventId}-${workflowId}-${nodeId}`,
      });
      if (!result.success) {
        logger.error(`Node ${nodeId} failed: ${result.error}`);
      }
    });
    await Promise.all(nodeExecutionPromises);
    logger.info(`Workflow ${workflowId} completed successfully`);
    return {
      success: true,
      results: Object.fromEntries(resultMap),
    };
  },
);
export default workflowAutomation;
