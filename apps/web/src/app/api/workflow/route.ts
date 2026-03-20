import { createManualWorkflowTriggerRouteHandler } from '@fluxery/plugins/triggers';

import { runWorkflowFromTrigger } from '@/workflow/triggers/run-workflow';

export const POST = createManualWorkflowTriggerRouteHandler({
  runWorkflow: runWorkflowFromTrigger,
});
