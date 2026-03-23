import { automation, type InferContext } from '@fluxery/inngest';
import { Inngest } from 'inngest';

import { db } from '@/db';
import type { WorkflowId } from '@/db/schema';
import { env } from '@/lib/env';
import logger from '@/lib/logger';

import { getWorkflowData } from './helpers';

import { nodeFns } from '../nodes/node-functions';
import { nodeHandlers } from '../nodes/node-handlers';
import { nodeSchemas } from '../nodes/node-schemas';

const devSuffix = env.NODE_ENV === 'development' ? '-dev' : '';
const appId = `flow-editor${devSuffix}`;
const functionId = `trigger-workflow${devSuffix}`;
const eventName = `workflow-automation${devSuffix}`;

export const inngest = new Inngest({
  id: appId,
  logger: logger,
});

export const workflowAutomation = inngest.createFunction(
  { id: functionId, retries: 2 },
  { event: eventName },
  async (context) => {
    return automation(
      context,
      nodeSchemas,
      nodeFns,
      (data) => {
        return { workflowId: data.workflowId as WorkflowId };
      },
      ({ workflowId }) => getWorkflowData(workflowId, db),
      {
        nodeHandlers,
      },
    );
  },
);

export const triggerWorkflow = async (
  data: InferContext<typeof nodeFns, typeof nodeHandlers, typeof nodeSchemas>,
) => {
  const eventData = await inngest.send({
    name: eventName,
    data: data,
  });
  const triggeredEventId = eventData.ids[0];
  if (triggeredEventId === undefined) {
    throw new Error('Inngest did not return an event id for workflow trigger');
  }

  return triggeredEventId;
};
