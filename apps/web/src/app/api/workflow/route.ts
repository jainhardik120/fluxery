import { createManualWorkflowTriggerRouteHandler } from '@hardik-jain/workflow-editor-inngest-backend/triggers';

import { runWorkflowFromTrigger } from '@/workflow/triggers/run-workflow';

export const POST = createManualWorkflowTriggerRouteHandler({
  runWorkflow: runWorkflowFromTrigger,
});
