import { automation } from '@workflow-editor';
import { Inngest } from 'inngest';

import { db } from '@/db';
import { env } from '@/lib/env';
import logger from '@/lib/logger';

import { getWorkflowData } from './helpers';

import { nodeFns } from '../nodes/node-functions';
import { nodeSchemas } from '../nodes/node-schemas';

export const inngest = new Inngest({
  id: `flow-editor${env.NODE_ENV === 'development' ? '-dev' : ''}`,
});

export const workflowAutomation = inngest.createFunction(
  { id: `trigger-workflow${env.NODE_ENV === 'development' ? '-dev' : ''}`, retries: 2 },
  { event: `workflow-automation${env.NODE_ENV === 'development' ? '-dev' : ''}` },
  async ({ event, step, runId }) => {
    return automation(event, step, runId, nodeSchemas, nodeFns, logger, (id) =>
      getWorkflowData(id, db),
    );
  },
);
