import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { flows } from '@/db/schema';
import { triggerWorkflow } from '@/workflow/execution/client';

import type { WorkflowId } from '@hardik-jain/workflow-editor-core';
import type { WorkflowTriggerContext } from '@hardik-jain/workflow-editor-plugins/triggers';

const WORKFLOW_NOT_FOUND = 'Workflow not found';

export const runWorkflowFromTrigger = async (
  workflowId: WorkflowId,
  trigger: WorkflowTriggerContext,
): Promise<string> => {
  const foundWorkflow = await db.select().from(flows).where(eq(flows.id, workflowId)).limit(1);

  const workflow = foundWorkflow[0];
  if (workflow === undefined) {
    throw new Error(WORKFLOW_NOT_FOUND);
  }

  return triggerWorkflow({
    trigger,
    userId: workflow.userId,
    workflowId,
  });
};
