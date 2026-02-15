import { automation, type InferContext } from '@hardik-jain/workflow-editor';
import { Inngest } from 'inngest';

import { db } from '@/db';
import { env } from '@/lib/env';
import logger from '@/lib/logger';

import { getWorkflowData } from './helpers';

import { nodeFns } from '../nodes/node-functions';
import { nodeSchemas } from '../nodes/node-schemas';

export const inngest = new Inngest({
  id: `flow-editor${env.NODE_ENV === 'development' ? '-dev' : ''}`,
  logger: logger,
});

export const workflowAutomation = inngest.createFunction(
  { id: `trigger-workflow${env.NODE_ENV === 'development' ? '-dev' : ''}`, retries: 2 },
  { event: `workflow-automation${env.NODE_ENV === 'development' ? '-dev' : ''}` },
  async (context) => {
    return automation(context, nodeSchemas, nodeFns, (id) => getWorkflowData(id, db));
  },
);

export const triggerWorkflow = async (data: InferContext<typeof nodeFns, typeof nodeSchemas>) => {
  const eventData = await inngest.send({
    name: `workflow-automation${env.NODE_ENV === 'development' ? '-dev' : ''}`,
    data: data,
  });
  return eventData.ids[0];
};
