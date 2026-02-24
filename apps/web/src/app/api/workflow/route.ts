import { createManualWorkflowTriggerRouteHandler } from '@hardik-jain/workflow-editor-plugins/triggers';

import { runWorkflowFromTrigger } from '@/workflow/triggers/run-workflow';

export const POST = createManualWorkflowTriggerRouteHandler({
  runWorkflow: runWorkflowFromTrigger,
});
